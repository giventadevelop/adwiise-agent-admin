/**
 * Seed sample catalog rows for tenant kcnj_parsippany_8 (Phase 2 follow-up visual checks).
 *
 * Usage:
 *   node scripts/_seed_parsippany_catalog.mjs
 *   node scripts/_seed_parsippany_catalog.mjs --tenant-id=kcnj_parsippany_8 --dry-run
 *
 * Env: NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_API_JWT_USER / NEXT_PUBLIC_API_JWT_PASS
 * (or API_JWT_* / AMPLIFY_API_JWT_*). Loads .env.local then optional kcnj-prod/.env.local.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const TAG = '[seed-p2-catalog]';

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
  const out = { tenantId: 'kcnj_parsippany_8', dryRun: false, count: 3 };
  for (const arg of argv) {
    if (arg.startsWith('--tenant-id=')) out.tenantId = arg.slice('--tenant-id='.length);
    else if (arg.startsWith('--count=')) out.count = Number(arg.slice('--count='.length)) || 3;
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

async function apiGet(token, path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: headers(token),
    cache: 'no-store',
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

async function apiPost(token, path, payload) {
  if (args.dryRun) {
    console.log(TAG, 'DRY-RUN POST', path, JSON.stringify(payload).slice(0, 200));
    return { ok: true, status: 200, body: { id: -1, ...payload } };
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: headers(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

function asArray(body) {
  if (Array.isArray(body)) return body;
  if (body?.content && Array.isArray(body.content)) return body.content;
  if (body?._embedded) {
    const vals = Object.values(body._embedded);
    if (vals[0] && Array.isArray(vals[0])) return vals[0];
  }
  return [];
}

function nowIso() {
  return new Date().toISOString();
}

async function ensureEvent(token) {
  const list = await apiGet(
    token,
    `/api/event-details?tenantId.equals=${encodeURIComponent(args.tenantId)}&size=5&sort=id,desc`
  );
  const events = asArray(list.body);
  if (events.length > 0) {
    console.log(TAG, 'using existing event', events[0].id, events[0].title);
    return events[0];
  }

  const start = new Date();
  start.setMonth(start.getMonth() + 2);
  const end = new Date(start);
  end.setHours(end.getHours() + 4);
  const payload = {
    title: 'Parsippany Sample Festival 2026',
    description: 'Sample event for admin catalog responsive checks (kcnj_parsippany_8).',
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    startTime: '18:00:00',
    endTime: '22:00:00',
    isActive: true,
    tenantId: args.tenantId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  const created = await apiPost(token, '/api/event-details', payload);
  if (!created.ok) {
    throw new Error(`Failed to create event: ${created.status} ${JSON.stringify(created.body)}`);
  }
  console.log(TAG, 'created event', created.body?.id, created.body?.title);
  return created.body;
}

async function seedIfEmpty(token, { path, listQuery, samples, label }) {
  const existing = await apiGet(token, `${path}?${listQuery}`);
  const rows = asArray(existing.body);
  if (rows.length >= args.count) {
    console.log(TAG, label, `already has ${rows.length} rows — skip`);
    return { skipped: true, count: rows.length, ids: rows.map((r) => r.id) };
  }

  const createdIds = [];
  for (const sample of samples.slice(0, args.count - rows.length)) {
    const res = await apiPost(token, path, sample);
    if (!res.ok) {
      console.error(TAG, label, 'create failed', res.status, res.body);
      continue;
    }
    createdIds.push(res.body?.id);
    console.log(TAG, label, 'created', res.body?.id);
  }
  return { skipped: false, count: rows.length + createdIds.length, ids: createdIds };
}

async function main() {
  console.log(TAG, 'API_BASE', API_BASE, 'tenant', args.tenantId, 'dryRun', args.dryRun);
  const token = await authenticate();
  const event = await ensureEvent(token);
  const eventRef = event?.id ? { id: event.id } : undefined;
  const ts = nowIso();

  const contacts = await seedIfEmpty(token, {
    label: 'event-contacts',
    path: '/api/event-contacts',
    listQuery: `tenantId.equals=${encodeURIComponent(args.tenantId)}&size=20`,
    samples: [
      {
        name: 'Maya Joseph',
        phone: '+1-973-555-0101',
        email: 'maya.joseph@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Arjun Nair',
        phone: '+1-973-555-0102',
        email: 'arjun.nair@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Priya Menon',
        phone: '+1-973-555-0103',
        email: 'priya.menon@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
    ],
  });

  const emails = await seedIfEmpty(token, {
    label: 'event-emails',
    path: '/api/event-emails',
    listQuery: `tenantId.equals=${encodeURIComponent(args.tenantId)}&size=20`,
    samples: [
      {
        email: 'info.parsippany@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        email: 'tickets.parsippany@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        email: 'sponsors.parsippany@example.com',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
    ],
  });

  const sponsors = await seedIfEmpty(token, {
    label: 'event-sponsors',
    path: '/api/event-sponsors',
    listQuery: `tenantId.equals=${encodeURIComponent(args.tenantId)}&size=20`,
    samples: [
      {
        name: 'Garden State Foods',
        type: 'GOLD',
        companyName: 'Garden State Foods LLC',
        tagline: 'Taste of New Jersey',
        isActive: true,
        priorityRanking: 1,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        name: 'Parsippany Bank',
        type: 'SILVER',
        companyName: 'Parsippany Community Bank',
        tagline: 'Local banking',
        isActive: true,
        priorityRanking: 2,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        name: 'Kerala Kitchen',
        type: 'BRONZE',
        companyName: 'Kerala Kitchen Inc',
        tagline: 'Authentic flavors',
        isActive: true,
        priorityRanking: 3,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
      },
    ],
  });

  const directors = await seedIfEmpty(token, {
    label: 'event-program-directors',
    path: '/api/event-program-directors',
    listQuery: `tenantId.equals=${encodeURIComponent(args.tenantId)}&size=20`,
    samples: [
      {
        name: 'Dr. Suresh Pillai',
        bio: 'Cultural programs lead for Parsippany chapter.',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Anitha Kurian',
        bio: 'Youth outreach and stage coordination.',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Ravi Thomas',
        bio: 'Logistics and volunteer coordination.',
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
    ],
  });

  const performers = await seedIfEmpty(token, {
    label: 'event-featured-performers',
    path: '/api/event-featured-performers',
    listQuery: `tenantId.equals=${encodeURIComponent(args.tenantId)}&size=20`,
    samples: [
      {
        name: 'Neha Krishnan',
        stageName: 'Neha K',
        role: 'Vocalist',
        isHeadliner: true,
        isActive: true,
        performanceOrder: 1,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Vikram Das',
        stageName: 'VD Beats',
        role: 'Percussion',
        isHeadliner: false,
        isActive: true,
        performanceOrder: 2,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
      {
        name: 'Lakshmi Rao',
        stageName: 'Lakshmi',
        role: 'Classical Dance',
        isHeadliner: false,
        isActive: true,
        performanceOrder: 3,
        tenantId: args.tenantId,
        createdAt: ts,
        updatedAt: ts,
        ...(eventRef ? { event: eventRef } : {}),
      },
    ],
  });

  console.log(TAG, 'DONE', {
    tenantId: args.tenantId,
    eventId: event?.id,
    contacts,
    emails,
    sponsors,
    directors,
    performers,
  });
}

main().catch((err) => {
  console.error(TAG, 'FAILED', err);
  process.exit(1);
});
