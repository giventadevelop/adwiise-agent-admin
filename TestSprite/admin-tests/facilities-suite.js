#!/usr/bin/env node

/**
 * Facility Rentals E2E (admin configuration + hub public booking + blackouts).
 *
 * Creates an isolated "[E2E] Facility <stamp>" space (public, active) with a rate plan and an
 * all-day blackout, exercises the booking workflow through the Next proxy (same backend rules the
 * admin and the public form use), checks the hub page /t/<tenant>/facilities, then drives the
 * admin Blackouts tab and the public calendar/form in Playwright. Everything it creates is
 * deleted at the end (bookings → blackout → rate plan → space), even when a check fails.
 *
 * Checks (high level):
 *   API   space / rate plan / blackout create; blackout rejects reversed range (Next action does
 *         this in the UI; the API check documents backend behaviour); availability lists BLACKOUT;
 *         booking inside blackout → 400; booking the day after an all-day blackout → REQUESTED
 *         (end is exclusive); overlap with a pending request → 400; end-before-start → 400;
 *         approve → APPROVED/CONFIRMED; deny → DENIED
 *   HUB   /t/<tenant>/facilities lists the E2E space; unknown tenant → 404 page
 *   UI    admin Blackouts tab: whole-days mode, reversed dates show inline error (nothing saved),
 *         E2E blackout listed with status; Spaces / Rate plans / Booking inbox tabs render;
 *         public calendar marks blackout days Closed and the next day Open; form shows the
 *         blackout conflict before submit
 *
 * Tenant: --facility-tenant=<id> | E2E_FACILITY_TENANT | the run tenant (--tenant=).
 * Flags:  --skip-ui (API + hub HTML only)
 *
 * Usage:
 *   node TestSprite/admin-tests/facilities-suite.js --tenant=tenant_demo_002 --port=3001
 *   cmd /c "set E2E_ALLOW_ANY_TENANT=1&& node TestSprite\admin-tests\facilities-suite.js --tenant=kcnj_parsippany_8 --port=3001"
 *
 * Note: booking requests trigger the tenant's normal REQUESTED / APPROVED / DENIED staff emails.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fromZonedTime } from 'date-fns-tz';
import {
  assertDemoTenant,
  assertAppReachable,
  resolveBaseUrl,
  resolveReachableBaseUrl,
  loadAuthJson,
  CoverageTracker,
  E2E_PREFIX,
  DEFAULT_E2E_BASE_URL,
  safeGoto,
} from '../lib/e2e-harness.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_STATE_PATH = path.join(__dirname, '.auth-state.json');
const args = process.argv.slice(2);
const skipUi = args.includes('--skip-ui') || process.env.E2E_FACILITIES_SKIP_UI === '1';
const facilityTenantArg = args.find((a) => a.startsWith('--facility-tenant='))?.split('=')[1];
const TZ = 'America/New_York';
const stamp = Date.now();
const SPACE_NAME = `${E2E_PREFIX} Facility ${String(stamp).slice(-6)}`;
const REASON = `${E2E_PREFIX} Blackout ${String(stamp).slice(-6)}`;
/** Unique-name regression: first create OK; second same name must be blocked. */
const DUP_NAME = `${E2E_PREFIX} Dup Space ${String(stamp).slice(-6)}`;
/** Distinct name used with a colliding slug → must get slug-2 (slug uniqueness still works). */
const SLUG_COLLISION_NAME = `${E2E_PREFIX} Slug Coll ${String(stamp).slice(-6)}`;
/** Two older spaces sharing a name (made before names were unique); editing one to attach a
 *  gallery album must save — prod showed React #441 / HTTP 500 here. */
const LEGACY_NAME = `${E2E_PREFIX} Legacy Twin ${String(stamp).slice(-6)}`;

/** Visible text that looks like a raw backend Problem / stack payload leaking into the UI. */
const RAW_ERROR_RE = /Minified React error|Server Components render|"type"\s*:\s*"https?:|"title"\s*:|problem\+json|"status"\s*:\s*5\d\d|Internal Server Error|duplicate key value|ux_facility_space__tenant_slug/i;

let BASE = DEFAULT_E2E_BASE_URL;
let TENANT = '';
const PROXY = () => `${BASE}/api/proxy`;
const brief = (t) => String(t || '').replace(/\s+/g, ' ').slice(0, 220);
const ok = (s) => s >= 200 && s < 300;

async function api(method, p, body) {
  const res = await fetch(`${PROXY()}${p}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': TENANT },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON */
  }
  return { status: res.status, text, json };
}

/** YYYY-MM-DD in the space timezone, `days` from today. Weekday-agnostic. */
function ymdInDays(days) {
  const d = new Date(Date.now() + days * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}
const zoned = (ymd, hhmm) => fromZonedTime(`${ymd}T${hhmm}:00`, TZ).toISOString();

async function main() {
  const runTenant = assertDemoTenant();
  TENANT = facilityTenantArg || process.env.E2E_FACILITY_TENANT || runTenant;
  const auth = loadAuthJson() || {};
  BASE = await resolveReachableBaseUrl(resolveBaseUrl(auth.baseUrl || DEFAULT_E2E_BASE_URL));
  await assertAppReachable(BASE);
  console.log(`[facilities] base=${BASE} tenant=${TENANT} ui=${!skipUi}`);

  const tracker = new CoverageTracker('facilities');
  const record = (p, status, message = '', kind = 'facilities', durationMs = 0) => {
    console.log(`  ${status === 'pass' ? '✓' : status === 'skip' ? '–' : '✗'} ${p}${message ? ` — ${message}` : ''}`);
    tracker.record({ path: p, status, kind, message, durationMs });
  };
  const check = (label, cond, detail = '', kind = 'api') => record(label, cond ? 'pass' : 'fail', cond ? '' : detail, kind);

  const created = { space: null, rate: null, blackout: null, bookings: [], extraSpaces: [] };
  const now = new Date().toISOString();
  // Blackout: two whole days ~75 days out; "after" = the day right after (must be bookable).
  const blackoutFirst = ymdInDays(75);
  const blackoutLast = addDays(blackoutFirst, 1);
  const dayAfter = addDays(blackoutLast, 1);

  try {
    // ---------- API: configuration ----------
    console.log('\n[facilities] Admin configuration (API via /api/proxy)');
    const sp = await api('POST', '/facility-spaces', {
      tenantId: TENANT,
      name: SPACE_NAME,
      slug: `e2e-facility-${stamp}`,
      description: 'Created by TestSprite facilities-suite; deleted at the end of the run.',
      capacity: 50,
      addressText: '1 E2E Way, Testville, NJ',
      isActive: true,
      isPublic: true,
      sortOrder: 999,
      paymentFlowMode: 'OFF',
      manualPaymentEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    created.space = sp.json?.id ?? null;
    check('Create space (public, active)', ok(sp.status) && created.space, `HTTP ${sp.status} ${brief(sp.text)}`);
    if (!created.space) throw new Error('space create failed — later checks need it');

    const list = await api('GET', `/facility-spaces?tenantId.equals=${encodeURIComponent(TENANT)}&size=200`);
    check('Space listed for tenant', ok(list.status) && (list.json || []).some((s) => s.id === created.space), `HTTP ${list.status}`);

    const rp = await api('POST', '/facility-rate-plans', {
      tenantId: TENANT,
      facilitySpaceId: created.space,
      rateType: 'HOURLY',
      amount: 50,
      depositAmount: 0,
      currency: 'USD',
      label: `${E2E_PREFIX} hourly`,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    created.rate = rp.json?.id ?? null;
    check('Create rate plan', ok(rp.status) && created.rate, `HTTP ${rp.status} ${brief(rp.text)}`);

    const bo = await api('POST', '/facility-blackouts', {
      tenantId: TENANT,
      facilitySpaceId: created.space,
      startAt: zoned(blackoutFirst, '00:00'),
      endAt: zoned(addDays(blackoutLast, 1), '00:00'),
      allDay: true,
      reason: REASON,
      createdAt: now,
      updatedAt: now,
    });
    created.blackout = bo.json?.id ?? null;
    check(`Create all-day blackout ${blackoutFirst}..${blackoutLast}`, ok(bo.status) && created.blackout, `HTTP ${bo.status} ${brief(bo.text)}`);
    check('Blackout saved with the space tenant', bo.json?.tenantId === TENANT, `tenantId=${bo.json?.tenantId}`);

    const from = zoned(blackoutFirst, '00:00');
    const to = zoned(addDays(dayAfter, 1), '00:00');
    const av = await api('GET', `/facility-spaces/${created.space}/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    const ivs = Array.isArray(av.json) ? av.json : [];
    check('Availability returns the BLACKOUT interval', ok(av.status) && ivs.some((i) => String(i.type).toUpperCase() === 'BLACKOUT'), `HTTP ${av.status} ${brief(av.text)}`);

    // ---------- API: booking workflow ----------
    console.log('\n[facilities] Booking workflow (backend rules)');
    const booking = (ymd, a, b, extra = {}) => ({
      tenantId: TENANT,
      facilitySpaceId: created.space,
      ratePlanId: created.rate,
      requesterName: `${E2E_PREFIX} Renter`,
      requesterEmail: 'e2e-facility@example.com',
      requesterPhone: '9735550100',
      purpose: 'TestSprite facilities-suite',
      startAt: zoned(ymd, a),
      endAt: zoned(ymd, b),
      status: 'REQUESTED',
      quotedAmount: 0,
      depositAmount: 0,
      currency: 'USD',
      ...extra,
    });

    const inBlackout = await api('POST', '/facility-bookings', booking(blackoutFirst, '10:00', '12:00'));
    if (inBlackout.json?.id) created.bookings.push(inBlackout.json.id);
    check('Booking inside blackout is rejected', inBlackout.status === 400 && /block|blackout/i.test(inBlackout.text), `HTTP ${inBlackout.status} ${brief(inBlackout.text)}`);

    const lastDayLate = await api('POST', '/facility-bookings', booking(blackoutLast, '22:00', '23:30'));
    if (lastDayLate.json?.id) created.bookings.push(lastDayLate.json.id);
    check('Booking late on the last blackout day is rejected', lastDayLate.status === 400, `HTTP ${lastDayLate.status}`);

    const okReq = await api('POST', '/facility-bookings', booking(dayAfter, '10:00', '12:00'));
    if (okReq.json?.id) created.bookings.push(okReq.json.id);
    check('Booking the day after the blackout → REQUESTED', ok(okReq.status) && okReq.json?.status === 'REQUESTED', `HTTP ${okReq.status} ${brief(okReq.text)}`);
    check('Quote filled from the rate plan', okReq.json ? Number(okReq.json.quotedAmount) > 0 : false, `quotedAmount=${okReq.json?.quotedAmount}`);

    const overlap = await api('POST', '/facility-bookings', booking(dayAfter, '11:00', '13:00'));
    if (overlap.json?.id) created.bookings.push(overlap.json.id);
    check('Overlapping request is rejected', overlap.status === 400 && /book|overlap/i.test(overlap.text), `HTTP ${overlap.status} ${brief(overlap.text)}`);

    const reversed = await api('POST', '/facility-bookings', booking(dayAfter, '16:00', '15:00'));
    if (reversed.json?.id) created.bookings.push(reversed.json.id);
    check('End before start is rejected', reversed.status === 400, `HTTP ${reversed.status}`);

    if (okReq.json?.id) {
      const ap = await api('POST', `/facility-bookings/${okReq.json.id}/approve`, { adminNotes: `${E2E_PREFIX} approve` });
      check('Approve request', ok(ap.status) && ['APPROVED', 'CONFIRMED', 'DEPOSIT_PENDING'].includes(ap.json?.status), `HTTP ${ap.status} ${brief(ap.text)}`);
    } else record('Approve request', 'skip', 'no booking');

    const second = await api('POST', '/facility-bookings', booking(dayAfter, '15:00', '17:00'));
    if (second.json?.id) {
      created.bookings.push(second.json.id);
      const dn = await api('POST', `/facility-bookings/${second.json.id}/deny`, { adminNotes: `${E2E_PREFIX} deny` });
      check('Deny request', ok(dn.status) && dn.json?.status === 'DENIED', `HTTP ${dn.status} ${brief(dn.text)}`);
    } else check('Second request for deny', false, `HTTP ${second.status} ${brief(second.text)}`);

    // ---------- Hub public page ----------
    console.log('\n[facilities] Hub public page');
    const hub = await fetch(`${BASE}/t/${encodeURIComponent(TENANT)}/facilities`);
    const hubHtml = await hub.text();
    const hubOpen = hubHtml.includes('sf-fr-') || hubHtml.includes('Facility Rentals');
    const hubLists = hubHtml.includes(SPACE_NAME);
    let hubAvailable = hub.status === 200 && hubLists;
    if (hub.status === 200 && !hubOpen) {
      record('Hub page lists the E2E space', 'skip', 'hub gate closed for this tenant (no tenant_settings row or website suspended)', 'hub');
    } else {
      check('Hub page lists the E2E space', hubAvailable, `HTTP ${hub.status}`, 'hub');
    }
    const bogus = await fetch(`${BASE}/t/e2e_no_such_tenant_${stamp}/facilities`);
    const bogusHtml = await bogus.text();
    check('Unknown tenant shows not-found', bogus.status === 404 || /404|not found|could not be found/i.test(bogusHtml), `HTTP ${bogus.status}`, 'hub');

    // ---------- UI ----------
    if (skipUi) {
      record('Admin + public UI checks', 'skip', '--skip-ui');
    } else {
      await runUi({ record, check, blackoutFirst, blackoutLast, dayAfter, hubAvailable, created, config: { ...auth, baseUrl: BASE } });
    }
  } catch (err) {
    record('Suite aborted', 'fail', brief(err.message));
  } finally {
    console.log('\n[facilities] Cleanup');
    for (const id of created.bookings) {
      const r = await api('DELETE', `/facility-bookings/${id}`);
      if (!ok(r.status)) console.warn(`  ! booking ${id} delete HTTP ${r.status}`);
    }
    if (created.blackout) await api('DELETE', `/facility-blackouts/${created.blackout}`);
    if (created.rate) await api('DELETE', `/facility-rate-plans/${created.rate}`);
    // Spaces made through the admin form (unique-name / slug-collision regressions) — sweep by name.
    for (const name of [DUP_NAME, SLUG_COLLISION_NAME, LEGACY_NAME]) {
      const namedRows = await api(
        'GET',
        `/facility-spaces?tenantId.equals=${encodeURIComponent(TENANT)}&name.equals=${encodeURIComponent(name)}&size=50`
      );
      for (const row of Array.isArray(namedRows.json) ? namedRows.json : []) {
        if (row?.id && !created.extraSpaces.includes(row.id)) created.extraSpaces.push(row.id);
      }
    }
    for (const id of created.extraSpaces) {
      const r = await api('DELETE', `/facility-spaces/${id}`);
      if (!ok(r.status)) console.warn(`  ! dup space ${id} delete HTTP ${r.status}`);
    }
    if (created.space) {
      const r = await api('DELETE', `/facility-spaces/${created.space}`);
      check('Cleanup: E2E space deleted', ok(r.status), `HTTP ${r.status} ${brief(r.text)}`, 'cleanup');
    }
  }

  const s = tracker.summary();
  tracker.write();
  if (s.fail > 0) {
    console.error(`\n[facilities] ${s.fail} check(s) failed.`);
    process.exit(1);
  }
  console.log(`\n[facilities] All checks passed (${s.pass} pass, ${s.skip} skip).`);
}

/** Address, contact email and capacity are required on Save/Update space (Gain, 2026-12-10). */
async function fillRequiredSpaceFields(page) {
  const defaults = [
    ['#space-address', 'E2E Hall, 1 Test Way, Parsippany, NJ'],
    ['#space-contact-email', 'e2e-facilities@example.org'],
    ['#space-capacity', '50'],
  ];
  for (const [sel, val] of defaults) {
    const el = page.locator(sel);
    if (!(await el.count().catch(() => 0))) continue;
    const cur = (await el.inputValue().catch(() => '')) || '';
    if (!cur.trim()) await el.fill(val).catch(() => {});
  }
}

async function runUi({ record, check, blackoutFirst, blackoutLast, dayAfter, hubAvailable, created, config }) {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    record('Admin + public UI checks', 'skip', 'playwright not installed');
    return;
  }
  const browser = await chromium.launch({ headless: config.headless !== false });
  const timeout = config.timeout || 45000;
  try {
    // ---- Admin (signed in) ----
    console.log('\n[facilities] Admin UI');
    let adminCtx = null;
    try {
      const { loadAuthState, createAuthenticatedContext, saveAuthState } = await import('../sanity-tests/authenticate-playwright.js');
      if (fs.existsSync(AUTH_STATE_PATH)) {
        ({ context: adminCtx } = await loadAuthState(browser, AUTH_STATE_PATH));
      } else if (config.email && config.password) {
        const r = await createAuthenticatedContext(browser, BASE, { email: config.email, password: config.password });
        adminCtx = r.context;
        await r.page.close();
        await saveAuthState(adminCtx, AUTH_STATE_PATH);
      }
    } catch (e) {
      record('Admin sign-in', 'fail', brief(e.message), 'ui-admin');
    }
    if (adminCtx) {
      const page = await adminCtx.newPage();
      const url = (tab) => `${BASE}/admin/facilities?tab=${tab}&tenant=${encodeURIComponent(TENANT)}`;
      await safeGoto(page, url('blackouts'), { timeout });
      if (page.url().includes('/sign-in')) {
        record('Admin Blackouts tab', 'fail', 'redirected to sign-in (refresh TestSprite/admin-tests/.auth-state.json)', 'ui-admin');
      } else {
        const modeDays = page.locator('[data-testid="blackout-mode-days"]');
        const okMode = await modeDays.waitFor({ timeout }).then(() => true, () => false);
        check('Blackouts tab: whole-days / specific-hours modes', okMode, 'mode buttons missing', 'ui-admin');
        if (okMode) {
          await page.fill('#blackout-start', blackoutLast);
          await page.fill('#blackout-end', blackoutFirst);
          await page.getByRole('button', { name: /save blackout/i }).click();
          const err = await page.locator('[data-testid="blackout-form-error"]').waitFor({ timeout: 5000 }).then(() => true, () => false);
          check('Reversed blackout dates show an inline error', err, 'no inline error', 'ui-admin');
          await page.getByRole('button', { name: /^clear$|clear search/i }).first().click().catch(() => {});
          const row = page.locator('[data-testid="blackout-row"]', { hasText: REASON });
          const listed = await row.first().waitFor({ timeout: 15000 }).then(() => true, () => false);
          check('E2E blackout listed with status', listed && /upcoming/i.test((await row.first().textContent().catch(() => '')) || ''), 'row not found', 'ui-admin');
        }
        // ---- Regression: unique space name + slug collision via the admin form ----
        await safeGoto(page, url('spaces'), { timeout });
        const nameInput = page.locator('#space-name');
        const slugInput = page.locator('#space-slug');
        if (await nameInput.waitFor({ timeout: 20000 }).then(() => true, () => false)) {
          // 0) Required fields: empty address/email/capacity blocks the save with inline errors
          await nameInput.fill(DUP_NAME);
          for (const sel of ['#space-address', '#space-contact-email', '#space-capacity']) {
            await page.locator(sel).fill('').catch(() => {});
          }
          await page.getByRole('button', { name: /^save space$/i }).first().click();
          const reqErrs = await Promise.all(
            ['space-address-error', 'space-contact-email-error', 'space-capacity-error'].map((id) =>
              page.locator(`[data-testid="${id}"]`).waitFor({ timeout: 5000 }).then(() => true, () => false)
            )
          );
          check('Space form: address, email and capacity are required', reqErrs.every(Boolean), `errors shown: ${reqErrs.join(',')}`, 'ui-admin');
          // Saving dialog appears immediately on click
          await fillRequiredSpaceFields(page);
          const clickAt = Date.now();
          await page.getByRole('button', { name: /^save space$/i }).first().click();
          const savingShown = await page.getByText(/saving space/i).first().waitFor({ timeout: 1500 }).then(() => true, () => false);
          check('Save space shows a saving dialog right away', savingShown, `not visible within 1.5s (${Date.now() - clickAt}ms)`, 'ui-admin');
          // 1) First create with DUP_NAME succeeds (submitted just above)
          const firstSaved = await page
            .getByText(/space (saved|created)|saved successfully/i)
            .first()
            .waitFor({ timeout: 20000 })
            .then(() => true, () => false);
          let body = (await page.locator('body').innerText().catch(() => '')) || '';
          let leak = body.match(RAW_ERROR_RE);
          check(`Admin form: create "${DUP_NAME}" succeeds`, firstSaved, leak ? `raw error shown: ${leak[0]}` : 'no success message', 'ui-admin');
          check('Admin form: no raw backend error after first save', !leak, leak ? `matched "${leak[0]}"` : '', 'ui-admin');
          await page.keyboard.press('Escape').catch(() => {});
          await page.getByRole('button', { name: /^ok$/i }).first().click({ timeout: 2000 }).catch(() => {});

          // Reload spaces tab so spaceOptions includes the new name (client uniqueness check)
          await safeGoto(page, url('spaces'), { timeout });
          await nameInput.waitFor({ timeout: 20000 }).catch(() => {});

          // 2) Second create with the same name must be blocked
          await nameInput.fill(DUP_NAME);
          await fillRequiredSpaceFields(page);
          await page.getByRole('button', { name: /^save space$/i }).first().click();
          const nameErrVisible = await page
            .locator('[data-testid="space-name-error"]')
            .waitFor({ timeout: 8000 })
            .then(() => true, () => false);
          const secondSuccess = await page
            .getByText(/space (saved|created)|saved successfully/i)
            .first()
            .waitFor({ timeout: 3000 })
            .then(() => true, () => false);
          body = (await page.locator('body').innerText().catch(() => '')) || '';
          leak = body.match(RAW_ERROR_RE);
          check(
            'Admin form: duplicate name shows unique-name error',
            nameErrVisible && /already exists for this tenant|unique name/i.test(
              (await page.locator('[data-testid="space-name-error"]').textContent().catch(() => '')) || body
            ),
            'no unique-name inline error',
            'ui-admin'
          );
          check('Admin form: duplicate name does not save', !secondSuccess, 'unexpected success dialog', 'ui-admin');
          check('Admin form: no raw backend error after duplicate name', !leak, leak ? `matched "${leak[0]}"` : '', 'ui-admin');

          const dupRows = await api(
            'GET',
            `/facility-spaces?tenantId.equals=${encodeURIComponent(TENANT)}&name.equals=${encodeURIComponent(DUP_NAME)}&size=50`
          );
          const dupList = Array.isArray(dupRows.json) ? dupRows.json : [];
          for (const r of dupList) if (r?.id && !created.extraSpaces.includes(r.id)) created.extraSpaces.push(r.id);
          check(
            'Duplicate name → only one space in API',
            dupList.length === 1,
            `found ${dupList.length}`,
            'ui-admin'
          );
          const baseSlug = (dupList[0]?.slug || '').trim();

          // 3) Distinct name + same slug → saved with -2 (slug uniqueness still works)
          if (baseSlug && (await slugInput.waitFor({ timeout: 5000 }).then(() => true, () => false))) {
            await nameInput.fill(SLUG_COLLISION_NAME);
            await slugInput.fill(baseSlug);
            await fillRequiredSpaceFields(page);
            await page.getByRole('button', { name: /^save space$/i }).first().click();
            const slugSaved = await page
              .getByText(/space (saved|created)|saved successfully/i)
              .first()
              .waitFor({ timeout: 20000 })
              .then(() => true, () => false);
            body = (await page.locator('body').innerText().catch(() => '')) || '';
            leak = body.match(RAW_ERROR_RE);
            check(
              `Admin form: create "${SLUG_COLLISION_NAME}" with colliding slug succeeds`,
              slugSaved,
              leak ? `raw error shown: ${leak[0]}` : 'no success message',
              'ui-admin'
            );
            check('Admin form: no raw backend error after slug collision save', !leak, leak ? `matched "${leak[0]}"` : '', 'ui-admin');
            await page.keyboard.press('Escape').catch(() => {});
            await page.getByRole('button', { name: /^ok$/i }).first().click({ timeout: 2000 }).catch(() => {});

            const collRows = await api(
              'GET',
              `/facility-spaces?tenantId.equals=${encodeURIComponent(TENANT)}&name.equals=${encodeURIComponent(SLUG_COLLISION_NAME)}&size=50`
            );
            const collList = Array.isArray(collRows.json) ? collRows.json : [];
            for (const r of collList) if (r?.id && !created.extraSpaces.includes(r.id)) created.extraSpaces.push(r.id);
            const collSlug = (collList[0]?.slug || '').trim();
            check(
              'Colliding slug → second space gets unique -2 slug',
              collList.length === 1 && collSlug !== baseSlug && /-2$/.test(collSlug),
              `base=${baseSlug} got=${collSlug} count=${collList.length}`,
              'ui-admin'
            );
          } else {
            record('Admin form: slug collision', 'skip', !baseSlug ? 'no base slug from first create' : '#space-slug not found');
          }
        } else {
          record('Admin form: unique space name', 'fail', '#space-name not found on Spaces tab', 'ui-admin');
        }

        // ---- Regression: edit one of two same-name (legacy) spaces and attach a gallery album ----
        {
          const twinIds = [];
          for (const n of [1, 2]) {
            const ts = new Date().toISOString();
            const r = await api('POST', '/facility-spaces', {
              tenantId: TENANT,
              name: LEGACY_NAME,
              slug: `e2e-legacy-twin-${stamp}-${n}`,
              isActive: true,
              isPublic: false,
              sortOrder: 998,
              paymentFlowMode: 'OFF',
              manualPaymentEnabled: false,
              // Twin 1 has amenities: Update space used to fail on these (duplicate amenity insert).
              ...(n === 1 ? { amenityCodes: ['DINING_HALL', 'PERFORMANCE_STAGE'] } : {}),
              createdAt: ts,
              updatedAt: ts,
            });
            if (r.json?.id) {
              twinIds.push(r.json.id);
              created.extraSpaces.push(r.json.id);
            }
          }
          const albumsRes = await api('GET', `/gallery-albums?tenantId.equals=${encodeURIComponent(TENANT)}&size=5&sort=id,desc`);
          const album = (Array.isArray(albumsRes.json) ? albumsRes.json : [])[0];
          if (twinIds.length !== 2) {
            record('Edit same-name space + attach album', 'fail', 'could not create the two legacy spaces', 'ui-admin');
          } else if (!album?.id) {
            record('Edit same-name space + attach album', 'skip', 'tenant has no gallery album', 'ui-admin');
          } else {
            await safeGoto(page, url('spaces'), { timeout });
            const twinSlug = `e2e-legacy-twin-${stamp}-1`;
            await page.fill('#spaces-slug', twinSlug).catch(() => {});
            await page.getByRole('button', { name: /^search$/i }).first().click().catch(() => {});
            // Edit exactly the twin's row (never "first Edit button" — that can hit a real space).
            await page
              .locator('tr', { hasText: twinSlug })
              .locator('button[title="Edit space"], [aria-label="Edit space"]')
              .first()
              .click({ timeout: 20000 });
            await page.locator('#space-name').filter({ hasText: '' }).waitFor({ timeout: 5000 }).catch(() => {});
            const editingName = await page.locator('#space-name').inputValue().catch(() => '');
            if (editingName !== LEGACY_NAME) throw new Error(`edit opened "${editingName}", expected the twin space`);
            await page.locator('#space-gallery-album').selectOption(String(album.id), { timeout: 15000 });
            const RENAMED = `${LEGACY_NAME} Renamed`;
            await page.locator('#space-name').fill(RENAMED);
            await fillRequiredSpaceFields(page);
            await page.getByRole('button', { name: /^update space$/i }).first().click();
            const updated = await page
              .getByText(/space updated|updated successfully/i)
              .first()
              .waitFor({ timeout: 20000 })
              .then(() => true, () => false);
            const body = (await page.locator('body').innerText().catch(() => '')) || '';
            const leak = body.match(RAW_ERROR_RE);
            check(
              'Edit space that has a same-name twin + attach album saves',
              updated && !leak,
              leak ? `raw error shown: ${leak[0]}` : 'no success message',
              'ui-admin'
            );
            const after = await api('GET', `/facility-spaces/${twinIds[0]}`);
            check('Album linked to the edited space', Number(after.json?.galleryAlbumId) === Number(album.id), `galleryAlbumId=${after.json?.galleryAlbumId}`, 'ui-admin');
            const codes = Array.isArray(after.json?.amenityCodes) ? after.json.amenityCodes : [];
            check('Amenities kept after Update space', codes.length === 2, `amenityCodes=${JSON.stringify(after.json?.amenityCodes)}`, 'ui-admin');
            // The spaces list must show the saved values without a page reload.
            const listRow = page.locator('#spaces-section tbody tr', { hasText: twinSlug });
            const listOk = await listRow
              .filter({ hasText: RENAMED })
              .first()
              .waitFor({ timeout: 10000 })
              .then(() => true, () => false);
            check('Spaces list shows the new name after Update space', listOk, 'renamed row not in list', 'ui-admin');
            await page.keyboard.press('Escape').catch(() => {});
            await page.getByRole('button', { name: /^ok$/i }).first().click({ timeout: 2000 }).catch(() => {});
          }
        }

        for (const [tab, needle] of [['spaces', SPACE_NAME], ['rates', `${E2E_PREFIX} hourly`], ['bookings', `${E2E_PREFIX} Renter`]]) {
          await safeGoto(page, url(tab), { timeout });
          // Lists render hidden phone cards (mobileCards) and <option>s before the desktop table,
          // so only count a visible match.
          const seen = await page
            .getByText(needle, { exact: false })
            .filter({ visible: true })
            .first()
            .waitFor({ timeout: 20000 })
            .then(() => true, () => false);
          check(`Admin ${tab} tab shows E2E data`, seen, `"${needle}" not visible`, 'ui-admin');
        }
      }
      await page.close();
      await adminCtx.close();
    } else {
      record('Admin UI checks', 'skip', 'no .auth-state.json and no auth.json email/password');
    }

    // ---- Public hub (anonymous, space timezone) ----
    console.log('\n[facilities] Public hub UI');
    if (!hubAvailable) {
      record('Public calendar + form', 'skip', 'hub page not available for this tenant');
      return;
    }
    const pubCtx = await browser.newContext({ timezoneId: TZ });
    const page = await pubCtx.newPage();
    await safeGoto(page, `${BASE}/t/${encodeURIComponent(TENANT)}/facilities`, { timeout });
    await page.getByRole('button', { name: new RegExp(SPACE_NAME.replace(/[[\]]/g, '\\$&')) }).first().click();
    const [y, m] = blackoutFirst.split('-').map(Number);
    await page.getByLabel('Year', { exact: true }).selectOption(String(y)).catch(() => {});
    await page.getByLabel('Month', { exact: true }).selectOption({ index: m - 1 }).catch(() => {});
    const cell = (ymd) => page.locator(`[aria-label^="${ymd},"]`).first();
    // Month intervals load async after the month changes — wait for the Closed paint.
    await page
      .waitForFunction(
        (ymd) => /closed/i.test(document.querySelector(`[aria-label^="${ymd},"]`)?.getAttribute('aria-label') || ''),
        blackoutFirst,
        { timeout: 20000 }
      )
      .catch(() => {});
    const firstLabel = await cell(blackoutFirst).getAttribute('aria-label', { timeout: 20000 }).catch(() => null);
    check('Public calendar: blackout day is Closed', /closed/i.test(firstLabel || ''), `aria-label=${firstLabel}`, 'ui-public');
    // dayAfter may be in the next month; only check when it is in the same month.
    if (dayAfter.slice(0, 7) === blackoutFirst.slice(0, 7)) {
      const afterLabel = await cell(dayAfter).getAttribute('aria-label').catch(() => null);
      check('Public calendar: day after blackout is Open', /open/i.test(afterLabel || ''), `aria-label=${afterLabel}`, 'ui-public');
    } else {
      record('Public calendar: day after blackout is Open', 'skip', 'next day is in the following month');
    }
    await page.fill('#sf-fr-start', `${blackoutFirst}T10:00`);
    await page.fill('#sf-fr-end', `${blackoutFirst}T12:00`);
    const conflict = await page.getByText(/closed \/ blackout period/i).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
    check('Public form flags the blackout before submit', conflict, 'no blackout message', 'ui-public');
    await pubCtx.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
