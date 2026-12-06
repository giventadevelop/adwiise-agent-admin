/**
 * Apply event email header + tenant site footer branding.
 *
 * Usage (from repo root, backend running):
 *   node scripts/apply-event-email-branding.mjs --tenant-id=keralacenter_org_9 --event-id=95
 *
 * Optional:
 *   --skip-promo          Do not create/update EVENT_PROMOTION template
 *   --skip-tenant-header  Do not set tenant emailHeaderImageUrl fallback
 *   --dry-run             Print resolved flyer/footer only; no writes
 *
 * Env: NEXT_PUBLIC_API_BASE_URL, API_JWT_USER / API_JWT_PASS (or AMPLIFY_/NEXT_PUBLIC_ variants)
 * Loads .env.local from this repo, then optionally F:/project_workspace/kcnj-prod/.env.local
 * for API credentials without overriding an already-set TENANT when --tenant-id is passed.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Blob } from 'node:buffer';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

function envValue(...keys) {
  for (const key of keys) {
    const value = process.env[key];
    if (value && value.trim()) return value.trim();
  }
  return '';
}

function parseArgs(argv) {
  const out = {
    tenantId: 'keralacenter_org_9',
    eventId: 95,
    skipPromo: false,
    skipTenantHeader: false,
    dryRun: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--tenant-id=')) out.tenantId = arg.slice('--tenant-id='.length);
    else if (arg.startsWith('--event-id=')) out.eventId = Number(arg.slice('--event-id='.length));
    else if (arg === '--skip-promo') out.skipPromo = true;
    else if (arg === '--skip-tenant-header') out.skipTenantHeader = true;
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
}

loadEnvFile(join(ROOT, '.env.local'));
loadEnvFile('F:/project_workspace/kcnj-prod/.env.local');

const API_BASE = envValue('NEXT_PUBLIC_API_BASE_URL') || 'http://localhost:8080';
const args = parseArgs(process.argv.slice(2));

async function authenticate() {
  const username = envValue('AMPLIFY_API_JWT_USER', 'API_JWT_USER', 'NEXT_PUBLIC_API_JWT_USER');
  const password = envValue('AMPLIFY_API_JWT_PASS', 'API_JWT_PASS', 'NEXT_PUBLIC_API_JWT_PASS');
  if (!username || !password) {
    throw new Error('API JWT credentials are missing from the environment.');
  }
  const response = await fetch(`${API_BASE}/api/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, rememberMe: false }),
  });
  if (!response.ok) {
    throw new Error(`Authentication failed with status ${response.status}`);
  }
  const body = await response.json();
  const token = body.id_token || body.token;
  if (!token) throw new Error('Authentication response did not include a token.');
  return token;
}

function headers(token, extra = {}) {
  return {
    Authorization: `Bearer ${token}`,
    'X-Tenant-ID': args.tenantId,
    ...extra,
  };
}

async function apiJson(token, path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers(token),
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': options.contentType || 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: response.ok, status: response.status, data, text };
}

function pickFlyerUrl(medias) {
  const rows = Array.isArray(medias) ? medias : medias?.content || [];
  const hero = rows.find((m) => m.isHomePageHeroImage && m.fileUrl);
  if (hero?.fileUrl) return { url: hero.fileUrl, source: 'isHomePageHeroImage', id: hero.id };
  const flyer = rows.find((m) => m.eventFlyer && m.fileUrl);
  if (flyer?.fileUrl) return { url: flyer.fileUrl, source: 'eventFlyer', id: flyer.id };
  const anyImage = rows.find((m) => m.fileUrl && String(m.fileContentType || m.contentType || '').startsWith('image'));
  if (anyImage?.fileUrl) return { url: anyImage.fileUrl, source: 'firstImage', id: anyImage.id };
  return null;
}

function loadKcnjFooterHtml() {
  const samplePath = join(ROOT, 'public/images/keralacenter_email/email_footer.html');
  if (!existsSync(samplePath)) {
    throw new Error(`Missing footer sample at ${samplePath}`);
  }
  return readFileSync(samplePath, 'utf8');
}

async function main() {
  console.log(`[branding] API=${API_BASE} tenant=${args.tenantId} event=${args.eventId} dryRun=${args.dryRun}`);
  const token = await authenticate();
  console.log('[branding] authenticated');

  const eventRes = await apiJson(token, `/api/event-details/${args.eventId}`);
  if (!eventRes.ok) {
    throw new Error(`Event ${args.eventId} not found (${eventRes.status}): ${String(eventRes.text).slice(0, 300)}`);
  }
  const event = eventRes.data;
  console.log(`[branding] event title=${event.title || event.eventName || '(none)'} currentHeader=${event.emailHeaderImageUrl || '(none)'}`);

  const mediaRes = await apiJson(
    token,
    `/api/event-medias?eventId.equals=${args.eventId}&size=100&sort=id,desc`
  );
  if (!mediaRes.ok) {
    throw new Error(`Failed to list event medias (${mediaRes.status})`);
  }
  const flyer = pickFlyerUrl(mediaRes.data);
  if (!flyer) {
    throw new Error(`No flyer/hero image found for event ${args.eventId}`);
  }
  console.log(`[branding] flyer source=${flyer.source} mediaId=${flyer.id} url=${flyer.url}`);

  const settingsRes = await apiJson(
    token,
    `/api/tenant-settings?tenantId.equals=${encodeURIComponent(args.tenantId)}&size=1`
  );
  if (!settingsRes.ok) {
    throw new Error(`Failed to load tenant settings (${settingsRes.status})`);
  }
  const settingsRows = Array.isArray(settingsRes.data)
    ? settingsRes.data
    : settingsRes.data?.content || [];
  const settings = settingsRows[0];
  if (!settings?.id) {
    throw new Error(`No tenant_settings row for ${args.tenantId}`);
  }
  console.log(
    `[branding] tenantSettings id=${settings.id} logo=${settings.logoImageUrl || '(none)'} footer=${settings.emailFooterHtmlUrl || '(none)'}`
  );

  const footerHtml = loadKcnjFooterHtml();

  if (args.dryRun) {
    console.log('[branding] dry-run complete — no writes');
    return;
  }

  // 1) Set event emailHeaderImageUrl via full PUT (sparse PATCH fails DTO validation)
  const eventPutPayload = {
    ...event,
    id: args.eventId,
    emailHeaderImageUrl: flyer.url,
    updatedAt: new Date().toISOString(),
  };
  delete eventPutPayload.createdBy;
  delete eventPutPayload.lastModifiedBy;
  const eventPutRes = await apiJson(token, `/api/event-details/${args.eventId}`, {
    method: 'PUT',
    body: JSON.stringify(eventPutPayload),
  });
  if (!eventPutRes.ok) {
    throw new Error(`Failed to update event header (${eventPutRes.status}): ${String(eventPutRes.text).slice(0, 400)}`);
  }
  console.log('[branding] updated event emailHeaderImageUrl');

  // 2) Upload tenant footer HTML
  const form = new FormData();
  form.append(
    'file',
    new Blob([footerHtml], { type: 'text/html' }),
    'email_footer.html'
  );
  const footerUploadRes = await fetch(
    `${API_BASE}/api/tenant-settings/upload/email-footer-html`,
    {
      method: 'POST',
      headers: headers(token),
      body: form,
    }
  );
  const footerUploadText = await footerUploadRes.text();
  let footerUploadData;
  try {
    footerUploadData = JSON.parse(footerUploadText);
  } catch {
    footerUploadData = { raw: footerUploadText };
  }
  if (!footerUploadRes.ok) {
    throw new Error(
      `Footer upload failed (${footerUploadRes.status}): ${footerUploadText.slice(0, 400)}`
    );
  }
  const footerUrl =
    footerUploadData.emailFooterHtmlUrl || footerUploadData.url || '';
  console.log(`[branding] uploaded footer html -> ${footerUrl || '(see response)'}`);
  console.log('[branding] footer upload response keys:', Object.keys(footerUploadData || {}));

  // Ensure tenant_settings.emailFooterHtmlUrl is set (upload endpoint may already persist)
  if (footerUrl && footerUrl !== settings.emailFooterHtmlUrl) {
    const settingsPatch = {
      id: settings.id,
      emailFooterHtmlUrl: footerUrl,
    };
    if (!args.skipTenantHeader) {
      settingsPatch.emailHeaderImageUrl = flyer.url;
    }
    const settingsPatchRes = await apiJson(token, `/api/tenant-settings/${settings.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(settingsPatch),
    });
    if (!settingsPatchRes.ok) {
      throw new Error(
        `Failed to patch tenant settings (${settingsPatchRes.status}): ${String(settingsPatchRes.text).slice(0, 400)}`
      );
    }
    console.log('[branding] patched tenant settings footer/header');
  } else if (!args.skipTenantHeader && settings.emailHeaderImageUrl !== flyer.url) {
    const settingsPatchRes = await apiJson(token, `/api/tenant-settings/${settings.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify({ id: settings.id, emailHeaderImageUrl: flyer.url }),
    });
    if (!settingsPatchRes.ok) {
      throw new Error(
        `Failed to patch tenant header (${settingsPatchRes.status}): ${String(settingsPatchRes.text).slice(0, 400)}`
      );
    }
    console.log('[branding] patched tenant emailHeaderImageUrl');
  }

  // 3) Promotion template for event
  if (!args.skipPromo) {
    const listPromo = await apiJson(
      token,
      `/api/promotion-email-templates?eventId.equals=${args.eventId}&templateType.equals=EVENT_PROMOTION&size=20`
    );
    const promoRows = Array.isArray(listPromo.data)
      ? listPromo.data
      : listPromo.data?.content || [];
    const existing = promoRows.find((t) => t.isActive) || promoRows[0];

    const fromEmail =
      existing?.fromEmail ||
      settings.email ||
      settings.ticketsFromEmail ||
      settings.salesFromEmail ||
      'tickets@keralacenter.org';

    const subject =
      existing?.subject ||
      `You're invited: ${event.title || event.eventName || 'Kerala Center Event'}`;

    const bodyHtml =
      existing?.bodyHtml ||
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1f2937;max-width:600px;margin:0 auto;padding:24px;">
  <p>Hello,</p>
  <p>Join us for <strong>${event.title || event.eventName || 'our upcoming event'}</strong>.</p>
  <p><a href="https://www.keralacenter.org/events/${args.eventId}" style="color:#2563eb;">View event details and get tickets</a></p>
  <p>We look forward to seeing you.</p>
  <p>— Kerala Center of New Jersey</p>
</div>`;

    const promoPayload = {
      eventId: args.eventId,
      templateName: existing?.templateName || `Event ${args.eventId} Promotion`,
      templateType: 'EVENT_PROMOTION',
      subject,
      fromEmail,
      bodyHtml,
      footerHtml,
      headerImageUrl: flyer.url,
      footerImageUrl: existing?.footerImageUrl || '',
      isActive: true,
      tenantId: args.tenantId,
      updatedAt: new Date().toISOString(),
    };

    if (existing?.id) {
      const updateRes = await apiJson(token, `/api/promotion-email-templates/${existing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...existing,
          ...promoPayload,
          id: existing.id,
          createdAt: existing.createdAt || new Date().toISOString(),
        }),
      });
      if (!updateRes.ok) {
        throw new Error(
          `Failed to update promo template (${updateRes.status}): ${String(updateRes.text).slice(0, 400)}`
        );
      }
      console.log(`[branding] updated EVENT_PROMOTION template id=${existing.id}`);
    } else {
      const createRes = await apiJson(token, `/api/promotion-email-templates`, {
        method: 'POST',
        body: JSON.stringify({
          ...promoPayload,
          id: null,
          createdAt: new Date().toISOString(),
        }),
      });
      if (!createRes.ok) {
        throw new Error(
          `Failed to create promo template (${createRes.status}): ${String(createRes.text).slice(0, 400)}`
        );
      }
      console.log(
        `[branding] created EVENT_PROMOTION template id=${createRes.data?.id || '(unknown)'}`
      );
    }
  }

  console.log('[branding] done');
  console.log(
    JSON.stringify(
      {
        eventId: args.eventId,
        tenantId: args.tenantId,
        emailHeaderImageUrl: flyer.url,
        emailFooterHtmlUrl: footerUrl || settings.emailFooterHtmlUrl || null,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[branding] FAILED:', err.message || err);
  process.exit(1);
});
