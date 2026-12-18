#!/usr/bin/env node

/**
 * Hard E2E: payment-provider readiness + Add Sold Ticket for the scoped tenant.
 *
 * Why this exists: inventory smoke / CRUD soft-pass never POSTs event-ticket-transactions,
 * so tripleValidationFailed / missing PMD never failed the ladder. This suite hard-fails when:
 *   - Stripe gateway for the tenant is incomplete (no row / no PMD / no webhook / inactive)
 *   - Tickets list blocks Add Sold Ticket (readiness banner)
 *   - Create Sold Ticket returns an error (incl. tripleValidationFailed)
 *
 * Domain note (local DB): tenant_demo_002 ("Demo tenant 002") has payment_provider_config
 * ready but NO organization.domain — it is not a satellite hostname tenant. Run this against
 * localhost with ?tenant=<id> (platform admin). For a real satellite domain tenant, pass
 * --tenant=keralacenter_org_9 (etc.) with E2E_ALLOW_ANY_TENANT=1 or matching E2E_EXPECTED_TENANT.
 *
 * Usage:
 *   node TestSprite/admin-tests/ticket-sold-payment-readiness-suite.js --tenant=tenant_demo_002 --port=3001
 *   cmd /c "set E2E_ALLOW_ANY_TENANT=1&& node TestSprite\admin-tests\ticket-sold-payment-readiness-suite.js --tenant=keralacenter_org_9 --port=3001"
 */

import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import {
  assertDemoTenant,
  assertAppReachable,
  requireAuthJson,
  CoverageTracker,
  E2E_PREFIX,
  withTenantQuery,
  ensureTenantContextOnPage,
  safeGoto,
  discoverDemoIds,
} from '../lib/e2e-harness.js';
import {
  createAuthenticatedContext,
  loadAuthState,
  saveAuthState,
} from '../sanity-tests/authenticate-playwright.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_STATE_PATH = path.join(__dirname, '.auth-state.json');
const stamp = Date.now();
const E2E_EMAIL = `e2e.sold.${stamp}@example.test`;
const E2E_TICKET_TYPE_NAME = `${E2E_PREFIX} SoldTT ${stamp}`;
const E2E_TICKET_TYPE_CODE = `E2E${String(stamp).slice(-6)}`;

function pmdFromConfigurationJson(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const cfg = JSON.parse(raw);
    const value =
      cfg.paymentMethodDomainId || cfg.payment_method_domain_id || cfg.stripePaymentMethodDomainId;
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
}

function evaluateStripeReadiness(tenantId, rows) {
  const stripe = (Array.isArray(rows) ? rows : []).filter(
    (r) => String(r.providerName || '').toUpperCase() === 'STRIPE'
  );
  if (!stripe.length) {
    return {
      ready: false,
      missing: ['stripe_row'],
      message: `No STRIPE payment_gateway_credentials row for ${tenantId}`,
    };
  }
  const preferred =
    stripe.find((r) => r.isActive !== false && (r.paymentMethodDomainId || pmdFromConfigurationJson(r.configurationJson))) ||
    stripe.find((r) => r.isActive !== false) ||
    stripe[0];
  const missing = [];
  if (preferred.isActive === false) missing.push('inactive');
  const pmd =
    (typeof preferred.paymentMethodDomainId === 'string' && preferred.paymentMethodDomainId.trim()) ||
    pmdFromConfigurationJson(preferred.configurationJson);
  if (!pmd) missing.push('payment_method_domain_id');
  if (!preferred.webhookSecretConfigured) missing.push('webhook_secret');
  return {
    ready: missing.length === 0,
    missing,
    paymentMethodDomainId: pmd || undefined,
    message: missing.length
      ? `Incomplete Stripe config for ${tenantId}: ${missing.join(', ')}`
      : `Stripe ready for ${tenantId} (pmd=${pmd})`,
  };
}

async function getAuthContext(browser, config) {
  if (fs.existsSync(AUTH_STATE_PATH)) {
    try {
      // loadAuthState returns { context, page } (older versions returned the context itself).
      const loaded = await loadAuthState(browser, AUTH_STATE_PATH);
      return loaded?.context ?? loaded;
    } catch {
      /* fall through */
    }
  }
  const { context } = await createAuthenticatedContext(browser, config.baseUrl, {
    email: config.email,
    password: config.password,
  });
  await saveAuthState(context, AUTH_STATE_PATH);
  return context;
}

async function fetchJson(page, baseUrl, urlPath) {
  const res = await page.request.get(`${baseUrl}${urlPath}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok()) {
    return { ok: false, status: res.status(), data: null, text: await res.text() };
  }
  return { ok: true, status: res.status(), data: await res.json(), text: '' };
}

function asArray(data) {
  if (Array.isArray(data)) return data;
  if (data?.content && Array.isArray(data.content)) return data.content;
  if (data?.id != null) return [data];
  return [];
}

async function resolveEventId(page, baseUrl, tenantId, fallbackId) {
  const q = withTenantQuery('/admin/manage-events', tenantId);
  await safeGoto(page, `${baseUrl}${q}`, { timeout: 45000, settleMs: 500 });
  await ensureTenantContextOnPage(page, tenantId);

  const link = page.locator('a[href*="/admin/events/"]').first();
  if ((await link.count()) > 0) {
    const href = await link.getAttribute('href');
    const m = href && href.match(/\/admin\/events\/(\d+)/);
    if (m) return Number(m[1]);
  }

  // Prefer an event whose tenantId matches (proxy may still return multi-tenant rows)
  const eventsRes = await fetchJson(
    page,
    baseUrl,
    `/api/proxy/event-details?size=25&sort=id,desc`
  );
  const rows = asArray(eventsRes.data);
  const match = rows.find((r) => r?.tenantId === tenantId) || rows[0];
  if (match?.id != null) return Number(match.id);
  if (fallbackId) return Number(fallbackId);
  return null;
}

async function ensureTicketType(page, baseUrl, tenantId, eventId, tracker) {
  const listPath = withTenantQuery(`/admin/events/${eventId}/ticket-types/list`, tenantId);
  const start = Date.now();
  await safeGoto(page, `${baseUrl}${listPath}`, { timeout: 45000, settleMs: 500 });
  await ensureTenantContextOnPage(page, tenantId);

  // Rows in the ticket types table (the old text regex `[E2E]` was a character class and matched almost anything).
  const existing = page.locator('table tbody tr').filter({ hasNotText: /No ticket types found/i });
  // Always create a tagged type so sold-ticket has a known option
  const openSelectors = [
    'button[aria-label*="Add New Ticket Type" i]',
    'button:has-text("Add New Ticket Type")',
    'button[aria-label*="Add Ticket" i]',
    'button:has-text("Add Ticket Type")',
    'button:has-text("Create")',
    'button[aria-label*="Create" i]',
  ];
  let opened = false;
  for (const sel of openSelectors) {
    const btn = page.locator(sel).first();
    if ((await btn.count()) === 0) continue;
    if (!(await btn.isVisible().catch(() => false))) continue;
    await btn.click({ timeout: 8000 }).catch(() => {});
    opened = true;
    await page.waitForTimeout(600);
    break;
  }

  if (!opened) {
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: 'Could not open Add Ticket Type UI',
      durationMs: Date.now() - start,
      meta: { tenantId, eventId },
    });
    return false;
  }

  const nameInput = page.locator('input[name="name"], input#name').first();
  const codeInput = page.locator('input[name="code"], input#code').first();
  if ((await nameInput.count()) === 0) {
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: 'Ticket type name field not found',
      durationMs: Date.now() - start,
      meta: { tenantId, eventId },
    });
    return false;
  }

  await nameInput.fill(E2E_TICKET_TYPE_NAME);
  if ((await codeInput.count()) > 0) await codeInput.fill(E2E_TICKET_TYPE_CODE);

  const priceInput = page.locator('input[name="price"], input#price').first();
  if ((await priceInput.count()) > 0) {
    await priceInput.fill('1.00');
  }
  // Other required fields on the ticket type form (description, quantities).
  const requiredDefaults = [
    ['textarea[name="description"]', `${E2E_PREFIX} sold-ticket test type (auto-removed)`],
    ['input[name="availableQuantity"]', '100'],
    ['input[name="minQuantityPerOrder"]', '1'],
    ['input[name="maxQuantityPerOrder"]', '10'],
  ];
  for (const [sel, val] of requiredDefaults) {
    const el = page.locator(sel).first();
    if ((await el.count()) === 0) continue;
    const cur = ((await el.inputValue().catch(() => '')) || '').trim();
    if (!cur || (sel.includes('Quantity') && Number(cur) <= 0)) await el.fill(val).catch(() => {});
  }

  // Prefer modal-specific submit buttons (avoid clicking the page's Search button[type="submit"] behind the overlay)
  const saveBtn = page
    .locator(
      'button:has-text("Create Ticket Type"), button:has-text("Save Changes"), button:has-text("Save"), [role="dialog"] button[type="submit"], div.fixed button[type="submit"]'
    )
    .first();
  await saveBtn.click({ timeout: 8000 });
  // The list must really show the new type (checked in table rows, not anywhere on the page).
  const createdVisible = await page
    .locator('table tbody tr', { hasText: E2E_TICKET_TYPE_NAME })
    .first()
    .waitFor({ timeout: 15000 })
    .then(() => true, () => false);
  if (!createdVisible) {
    const formErrors = (await page.locator('.text-red-500, .text-red-600, .text-red-700').allInnerTexts().catch(() => []))
      .map((t) => t.trim())
      .filter(Boolean);
    if (formErrors.length) console.log(`  ! ticket type form errors: ${formErrors.join(' | ').slice(0, 300)}`);
  }
  tracker.record({
    path: listPath,
    status: createdVisible || (await existing.count()) > 0 ? 'pass' : 'fail',
    kind: 'ticket-flow',
    message: createdVisible
      ? `Created ticket type ${E2E_TICKET_TYPE_NAME}`
      : (await existing.count()) > 0
        ? 'Ticket type create unclear; list still has types'
        : 'Ticket type create failed (row not visible)',
    durationMs: Date.now() - start,
    meta: { tenantId, eventId },
  });
  return createdVisible || (await existing.count()) > 0;
}

async function addSoldTicket(page, baseUrl, tenantId, eventId, tracker) {
  const listPath = withTenantQuery(`/admin/events/${eventId}/tickets/list`, tenantId);
  const start = Date.now();
  await safeGoto(page, `${baseUrl}${listPath}`, { timeout: 45000, settleMs: 800 });
  await ensureTenantContextOnPage(page, tenantId);

  const banner = page.locator('text=/Payment provider not configured|Payment provider incomplete|Configure payments/i');
  const addBtn = page.locator('button[aria-label="Add Sold Ticket"]').first();

  if ((await addBtn.count()) === 0) {
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: 'Add Sold Ticket button not found',
      durationMs: Date.now() - start,
      meta: { tenantId, eventId },
    });
    return false;
  }

  const disabled = await addBtn.isDisabled().catch(() => false);
  if (disabled || (await banner.count()) > 0) {
    const bannerText = (await banner.first().textContent().catch(() => '')) || '';
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: `Add Sold Ticket blocked by payment readiness. ${bannerText.slice(0, 200)}`,
      durationMs: Date.now() - start,
      meta: { tenantId, eventId, salesBlocked: true },
    });
    return false;
  }

  await addBtn.click();
  // The tickets list has its own search filters (email, status) behind the modal; scope every field to the modal form.
  const form = page.locator('form:has(input[name="firstName"])').first();
  await form.waitFor({ timeout: 10000 });

  await form.locator('input[name="firstName"]').fill('E2E');
  await form.locator('input[name="lastName"]').fill('SoldTicket');
  // The tickets list also has a "Search by email" box named email (type=text); target the form field.
  await form.locator('input[name="email"]').fill(E2E_EMAIL);

  const typeSelect = form.locator('select[name="ticketTypeId"]');
  const optionCount = await typeSelect.locator('option').count();
  if (optionCount < 2) {
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: 'No ticket types available in Add Sold Ticket modal',
      durationMs: Date.now() - start,
      meta: { tenantId, eventId },
    });
    return false;
  }
  // Prefer the E2E type if present
  const e2eOption = typeSelect.locator(`option:has-text("${E2E_PREFIX}")`).first();
  if ((await e2eOption.count()) > 0) {
    const val = await e2eOption.getAttribute('value');
    if (val) await typeSelect.selectOption(val);
  } else {
    await typeSelect.selectOption({ index: 1 });
  }

  await form.locator('input[name="quantity"]').fill('1');
  await form.locator('select[name="status"]').selectOption('COMPLETED');
  await form.locator('select[name="paymentMethod"]').selectOption('CASH').catch(async () => {
    // enum may differ; leave default
  });
  await form.locator('input[name="paymentReference"]').fill(`E2E-REF-${stamp}`);

  await page.locator('button:has-text("Create Sold Ticket")').filter({ visible: true }).last().click();
  await page.waitForTimeout(2500);

  const saveError = page.locator('.text-red-700, .bg-red-50').filter({
    hasText: /Failed|tripleValidation|paymentMethodDomain|Payment provider|error/i,
  });
  if ((await saveError.count()) > 0 && (await saveError.first().isVisible().catch(() => false))) {
    const errText = ((await saveError.first().textContent()) || '').trim();
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: `Create Sold Ticket failed: ${errText.slice(0, 400)}`,
      durationMs: Date.now() - start,
      meta: { tenantId, eventId, email: E2E_EMAIL },
    });
    return false;
  }

  // Modal should close on success; email may appear in the list
  const modalStillOpen = await page.locator('text=Create Sold Ticket').isVisible().catch(() => false);
  const emailVisible = await page.locator(`text=${E2E_EMAIL}`).first().isVisible().catch(() => false);

  if (modalStillOpen && !emailVisible) {
    tracker.record({
      path: listPath,
      status: 'fail',
      kind: 'ticket-flow',
      message: 'Create Sold Ticket did not complete (modal still open, no row)',
      durationMs: Date.now() - start,
      meta: { tenantId, eventId, email: E2E_EMAIL },
    });
    return false;
  }

  tracker.record({
    path: listPath,
    status: 'pass',
    kind: 'ticket-flow',
    message: emailVisible
      ? `Sold ticket created for ${E2E_EMAIL}`
      : 'Sold ticket create completed (modal closed)',
    durationMs: Date.now() - start,
    meta: { tenantId, eventId, email: E2E_EMAIL },
  });
  return true;
}

/** Remove the [E2E] sold ticket and ticket type this run created (best effort). */
async function cleanupE2eRows(page, baseUrl, eventId) {
  if (!eventId) return;
  const del = async (resource, id) => {
    const res = await page.request.delete(`${baseUrl}/api/proxy/${resource}/${id}`).catch(() => null);
    const ok = res && (res.ok() || res.status() === 404);
    console.log(`  ${ok ? '✓' : '!'} cleanup ${resource}/${id}${ok ? '' : ` HTTP ${res?.status?.() ?? 'n/a'}`}`);
  };
  const tx = await fetchJson(
    page,
    baseUrl,
    `/api/proxy/event-ticket-transactions?eventId.equals=${eventId}&email.contains=${encodeURIComponent('e2e.sold.')}&size=50`
  );
  // This run's sold ticket plus any left by an earlier aborted run (test-only emails).
  for (const row of asArray(tx.data).filter((r) => /^e2e\.sold\.\d+@example\.test$/i.test(r?.email || ''))) {
    const items = await fetchJson(page, baseUrl, `/api/proxy/event-ticket-transaction-items?transactionId.equals=${row.id}&size=50`);
    for (const item of asArray(items.data)) if (item?.id != null) await del('event-ticket-transaction-items', item.id);
    if (row?.id != null) await del('event-ticket-transactions', row.id);
  }
  const types = await fetchJson(
    page,
    baseUrl,
    `/api/proxy/event-ticket-types?eventId.equals=${eventId}&name.contains=${encodeURIComponent('SoldTT')}&size=50`
  );
  const ttPrefix = `${E2E_PREFIX} SoldTT `;
  for (const row of asArray(types.data)) {
    if (row?.id != null && String(row.name || '').startsWith(ttPrefix)) await del('event-ticket-types', row.id);
  }
}

async function recordTenantDomainContext(page, baseUrl, tenantId, tracker) {
  const start = Date.now();
  const settingsRes = await fetchJson(
    page,
    baseUrl,
    `/api/proxy/tenant-settings?tenantId.equals=${encodeURIComponent(tenantId)}&size=5`
  );
  const rows = asArray(settingsRes.data);
  const row = rows.find((r) => r.tenantId === tenantId) || rows[0];
  const org = row?.tenantOrganization || {};
  const domain = org.domain || org.websiteUrl || '';
  const msg = domain
    ? `Tenant ${tenantId} org domain/website: ${domain}`
    : `Tenant ${tenantId} has no organization.domain (not a satellite hostname tenant; OK for localhost ?tenant= E2E)`;

  tracker.record({
    path: '/admin/tenant-management/settings',
    status: 'pass',
    kind: 'ticket-flow',
    message: msg,
    durationMs: Date.now() - start,
    meta: {
      tenantId,
      organizationId: org.id ?? null,
      domain: domain || null,
      hasSatelliteDomain: Boolean(domain),
    },
  });
  console.log(`  ○ domain: ${msg}`);
}

async function main() {
  const tenantId = assertDemoTenant();
  const config = requireAuthJson();
  await assertAppReachable(config.baseUrl);
  const ids = await discoverDemoIds(config.baseUrl);
  const tracker = new CoverageTracker('ticket-sold-payment');
  console.log(`[ticket-sold] Using tenantId=${tenantId}`);

  const browser = await chromium.launch({ headless: config.headless !== false });
  let context;
  try {
    context = await getAuthContext(browser, config);
    const page = await context.newPage();

    console.log('\n[ticket-sold] 1) Tenant domain context…');
    await recordTenantDomainContext(page, config.baseUrl, tenantId, tracker);

    console.log('[ticket-sold] 2) Stripe payment-gateway readiness (API)…');
    {
      const start = Date.now();
      const credRes = await fetchJson(
        page,
        config.baseUrl,
        `/api/proxy/payment-gateway-credentials?tenantId=${encodeURIComponent(tenantId)}`
      );
      if (!credRes.ok) {
        tracker.record({
          path: '/api/proxy/payment-gateway-credentials',
          status: 'fail',
          kind: 'ticket-flow',
          message: `Credentials GET failed HTTP ${credRes.status}: ${(credRes.text || '').slice(0, 200)}`,
          durationMs: Date.now() - start,
          meta: { tenantId },
        });
        console.log('  ✗ credentials GET failed');
      } else {
        const readiness = evaluateStripeReadiness(tenantId, asArray(credRes.data));
        tracker.record({
          path: '/api/proxy/payment-gateway-credentials',
          status: readiness.ready ? 'pass' : 'fail',
          kind: 'ticket-flow',
          message: readiness.message,
          durationMs: Date.now() - start,
          meta: {
            tenantId,
            missing: readiness.missing,
            paymentMethodDomainId: readiness.paymentMethodDomainId,
          },
        });
        console.log(`  ${readiness.ready ? '✓' : '✗'} ${readiness.message}`);
        if (!readiness.ready) {
          console.log(
            '  → Fix: Admin → Tenant Settings → Integrations → STRIPE with PMD + webhook secret\n' +
              '     See documentation/domain_agnostic_payment/SATELLITE_TICKETING_PAYMENT_PROVIDER_CHECKLIST.md'
          );
        }
      }
    }

    console.log('[ticket-sold] 3) Resolve event + ensure ticket type…');
    const eventId = await resolveEventId(page, config.baseUrl, tenantId, ids.eventId);
    if (!eventId) {
      tracker.record({
        path: '/admin/manage-events',
        status: 'fail',
        kind: 'ticket-flow',
        message: 'No eventId found for tenant — create an event first',
        meta: { tenantId },
      });
      console.log('  ✗ no eventId');
    } else {
      console.log(`  ○ eventId=${eventId}`);
      tracker.record({
        path: `/admin/events/${eventId}`,
        status: 'pass',
        kind: 'ticket-flow',
        message: `Using eventId=${eventId}`,
        meta: { tenantId, eventId },
      });
      await ensureTicketType(page, config.baseUrl, tenantId, eventId, tracker);

      console.log('[ticket-sold] 4) Add Sold Ticket (hard assert)…');
      try {
        await addSoldTicket(page, config.baseUrl, tenantId, eventId, tracker);
      } catch (err) {
        tracker.record({
          path: withTenantQuery(`/admin/events/${eventId}/tickets/list`, tenantId),
          status: 'fail',
          kind: 'ticket-flow',
          message: `Add Sold Ticket threw: ${String(err.message || err).split('\n')[0].slice(0, 300)}`,
          meta: { tenantId, eventId },
        });
        console.log(`  ✗ Add Sold Ticket threw: ${String(err.message || err).split('\n')[0]}`);
      }

      if (process.env.E2E_KEEP_SEED === '1' || process.argv.includes('--keep-seed')) {
        console.log('[ticket-sold] 5) Cleanup skipped (--keep-seed)');
      } else {
        console.log('[ticket-sold] 5) Cleanup [E2E] sold ticket + ticket type…');
        await cleanupE2eRows(page, config.baseUrl, eventId).catch((e) => console.log(`  ! cleanup error: ${e.message}`));
      }
    }

    await page.close();
  } finally {
    if (context) await context.close();
    await browser.close();
  }

  tracker.write();
  const summary = tracker.summary();
  console.log(
    `\n[ticket-sold] Done — pass=${summary.pass} fail=${summary.fail} skip=${summary.skip || 0}`
  );
  if (summary.fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
