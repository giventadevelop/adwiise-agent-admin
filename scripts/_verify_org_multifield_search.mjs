/**
 * Verifies backend paths used by fetchTenantOrganizationListPageServer:
 * - organizationName.contains=md
 * - tenant-settings tenantId.contains=md_strikers_10
 * - /api/tenant-organizations/search?q=md_strikers_10 (if deployed)
 */
import 'dotenv/config';
import { config } from 'dotenv';
config({ path: '.env.local' });

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
const JWT_USER =
  process.env.AMPLIFY_API_JWT_USER ||
  process.env.API_JWT_USER ||
  process.env.NEXT_PUBLIC_API_JWT_USER;
const JWT_PASS =
  process.env.AMPLIFY_API_JWT_PASS ||
  process.env.API_JWT_PASS ||
  process.env.NEXT_PUBLIC_API_JWT_PASS;
const TENANT_ID = process.env.NEXT_PUBLIC_TENANT_ID || '';

async function getJwt() {
  const res = await fetch(`${API_BASE}/api/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: JWT_USER, password: JWT_PASS, rememberMe: true }),
  });
  if (!res.ok) throw new Error(`authenticate ${res.status}`);
  const data = await res.json();
  return data.id_token || data.idToken || data.token;
}

async function get(path, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Tenant-ID': TENANT_ID,
    },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text.slice(0, 200);
  }
  return { status: res.status, total: res.headers.get('x-total-count'), body };
}

function summarizeOrgs(body) {
  const rows = Array.isArray(body) ? body : body?.content || [];
  return rows.slice(0, 5).map((o) => ({
    id: o.id,
    name: o.organizationName,
    domain: o.domain,
    websiteTenantIds: o.websiteTenantIds,
  }));
}

function summarizeSettings(body) {
  const rows = Array.isArray(body) ? body : body?.content || [];
  return rows.slice(0, 5).map((s) => ({
    tenantId: s.tenantId,
    orgId: s.tenantOrganization?.id ?? s.tenantOrganizationId,
  }));
}

const token = await getJwt();

const byName = await get(
  '/api/tenant-organizations?page=0&size=10&organizationName.contains=md',
  token,
);
console.log('name.contains=md', {
  status: byName.status,
  total: byName.total,
  sample: summarizeOrgs(byName.body),
});

const byTenantSettings = await get(
  '/api/tenant-settings?page=0&size=20&tenantId.contains=md_strikers_10',
  token,
);
console.log('settings tenantId.contains=md_strikers_10', {
  status: byTenantSettings.status,
  total: byTenantSettings.total,
  sample: summarizeSettings(byTenantSettings.body),
});

const search = await get(
  '/api/tenant-organizations/search?page=0&size=10&q=md_strikers_10',
  token,
);
console.log('workspace search q=md_strikers_10', {
  status: search.status,
  total: search.total,
  sample: search.status === 404 ? 'endpoint missing (legacy fallback)' : summarizeOrgs(search.body),
});

const searchMd = await get('/api/tenant-organizations/search?page=0&size=10&q=md', token);
console.log('workspace search q=md', {
  status: searchMd.status,
  total: searchMd.total,
  sample: searchMd.status === 404 ? 'endpoint missing' : summarizeOrgs(searchMd.body),
});
