#!/usr/bin/env node

/**
 * API-level E2E: product media upload limits (240MB images / 2.5GB videos) through the real
 * browser path — presign via the Next proxy, PUT straight to S3, then each section's upload
 * route with a `__staged__.file` reference (what stageFileIfLarge + appendUploadFile send).
 *
 * Covers every admin image uploader (tenant branding, facility space cover, event / promotion
 * email images, focus group + gallery covers, sponsors, performers, directors, executive
 * committee, agenda, tournaments), small non-staged multipart, event-media direct upload
 * (image + video) and the presign size limits. See .cursor/rules/image_upload_size_staging_amplify.mdc.
 *
 * Modes:
 *   --quick           10MB images on every section + 40MB video + limit checks (default from run-e2e-full --quick)
 *   (default)         10MB and 80MB images on every section + 240MB edge image + 500MB video
 *   --big-video       also upload a ~2.4GB video end to end (needs fast upstream; ~4 min at 10MB/s)
 *   --skip-branding   skip tenant logo / email header / facility banner / default hero (they overwrite tenant images)
 *
 * Usage:
 *   node TestSprite/admin-tests/media-upload-limits-suite.js --tenant=tenant_demo_002 --port=3001
 *   cmd /c "set E2E_ALLOW_ANY_TENANT=1&& node TestSprite\admin-tests\media-upload-limits-suite.js --tenant=kcnj_parsippany_8 --port=3001 --big-video"
 *
 * Creates [E2E]-titled event_media rows and replaces the tenant's branding images (use a test tenant).
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import tls from 'tls';
import zlib from 'zlib';
import crypto from 'crypto';
import { Readable } from 'stream';
import {
  assertDemoTenant,
  assertAppReachable,
  resolveBaseUrl,
  resolveReachableBaseUrl,
  loadAuthJson,
  CoverageTracker,
  E2E_PREFIX,
  DEFAULT_E2E_BASE_URL,
} from '../lib/e2e-harness.js';

// Trust the OS certificate store too (corporate TLS inspection breaks Node -> S3 otherwise).
try {
  if (typeof tls.getCACertificates === 'function' && typeof tls.setDefaultCACertificates === 'function') {
    tls.setDefaultCACertificates([...tls.getCACertificates('default'), ...tls.getCACertificates('system')]);
  }
} catch {
  /* older Node: run with --use-system-ca if S3 PUTs fail with UNABLE_TO_VERIFY_LEAF_SIGNATURE */
}

const MB = 1024 * 1024;
const IMAGE_MAX_MB = 240;
const VIDEO_MAX_MB = 2560;
const args = process.argv.slice(2);
const isQuick = args.includes('--quick');
const bigVideo = args.includes('--big-video') || process.env.E2E_UPLOAD_BIG_VIDEO === '1';
const skipBranding = args.includes('--skip-branding') || process.env.E2E_SKIP_BRANDING_UPLOADS === '1';
const IMAGE_SIZES_MB = isQuick ? [10] : [10, 80];
const TMP = path.join(os.tmpdir(), 'adwiise-e2e-media');
fs.mkdirSync(TMP, { recursive: true });

// ---------- test files ----------
function crc32(buf) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    let c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** Valid uncompressed PNG (gradient) of roughly `mb` megabytes. */
function makePng(mb) {
  const file = path.join(TMP, `e2e_${mb}mb.png`);
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const side = Math.floor(Math.sqrt((mb * MB - 4096) / 3));
  const row = side * 3 + 1;
  const raw = Buffer.alloc(row * side);
  for (let y = 0; y < side; y++) {
    const o = y * row;
    for (let x = 0; x < side; x++) {
      raw[o + 1 + x * 3] = (x * 255) / side;
      raw[o + 2 + x * 3] = (y * 255) / side;
      raw[o + 3 + x * 3] = 160;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(side, 0);
  ihdr.writeUInt32BE(side, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 0 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, png);
  return png;
}
/** Random-content file used as a "video" (backend does not decode media). */
function makeBinFile(mb) {
  const file = path.join(TMP, `e2e_${mb}mb.mp4`);
  const bytes = mb * MB;
  if (!fs.existsSync(file) || fs.statSync(file).size !== bytes) {
    const fd = fs.openSync(file, 'w');
    const blk = crypto.randomBytes(8 * MB);
    for (let o = 0; o < bytes; o += blk.length) fs.writeSync(fd, blk, 0, Math.min(blk.length, bytes - o));
    fs.closeSync(fd);
  }
  return { file, bytes };
}

// ---------- HTTP helpers ----------
let BASE = DEFAULT_E2E_BASE_URL;
let TENANT = '';
const PROXY = () => `${BASE}/api/proxy`;
const jsonHeaders = () => ({ 'Content-Type': 'application/json', 'X-Tenant-ID': TENANT });
const q = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
const brief = (t) => String(t || '').replace(/\s+/g, ' ').slice(0, 220);

async function presign(fileName, contentType, fileSize, eventId) {
  const res = await fetch(`${PROXY()}/event-medias/direct-upload/presign`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ tenantId: TENANT, eventId: eventId ?? null, fileName, contentType, fileSize }),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  return { status: res.status, text, json };
}

async function putToS3(target, body, bytes) {
  const init = { method: 'PUT', headers: { 'Content-Type': target.contentType, 'Content-Length': String(bytes) }, body };
  if (!Buffer.isBuffer(body)) init.duplex = 'half';
  const res = await fetch(target.uploadUrl, init);
  if (!res.ok) throw new Error(`S3 PUT ${res.status}: ${brief(await res.text())}`);
}

async function stage(buf, fileName, contentType) {
  const p = await presign(fileName, contentType, buf.length);
  if (p.status !== 200) throw new Error(`presign ${p.status}: ${brief(p.text)}`);
  await putToS3(p.json, buf, buf.length);
  return { key: p.json.stagingKey, fileName, contentType: p.json.contentType };
}

let backendJwt = null;
async function getBackendJwt() {
  if (backendJwt) return backendJwt;
  const api = (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.API_BASE_URL || '').replace(/\/$/, '');
  const username = process.env.API_JWT_USER || process.env.NEXT_PUBLIC_API_JWT_USER || process.env.AMPLIFY_API_JWT_USER;
  const password = process.env.API_JWT_PASS || process.env.NEXT_PUBLIC_API_JWT_PASS || process.env.AMPLIFY_API_JWT_PASS;
  if (!api || !username || !password) throw new Error('backend URL / API JWT credentials not set in .env.local');
  const res = await fetch(`${api}/api/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const j = await res.json();
  backendJwt = { api, token: j.id_token || j.token || j.idToken };
  return backendJwt;
}

async function postForm(url, fileField, fileValue, { fields = {}, backend = false } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, String(v));
  if (fileValue instanceof Blob) fd.append(fileField, fileValue, 'e2e_small.png');
  else fd.append(`__staged__.${fileField}`, JSON.stringify(fileValue));
  const headers = { 'X-Tenant-ID': TENANT };
  let target = url;
  if (backend) {
    const { api, token } = await getBackendJwt();
    headers.Authorization = `Bearer ${token}`;
    target = `${api}${url}`;
  }
  const res = await fetch(target, { method: 'POST', headers, body: fd });
  return { status: res.status, text: await res.text() };
}

// ---------- discovery ----------
async function firstRow(resource, extra = {}) {
  try {
    const res = await fetch(`${PROXY()}/${resource}?${q({ 'tenantId.equals': TENANT, size: 1, sort: 'id,desc', ...extra })}`, {
      headers: { Accept: 'application/json', 'X-Tenant-ID': TENANT },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const arr = Array.isArray(data) ? data : data?.content || [];
    return arr[0] || null;
  } catch {
    return null;
  }
}

/** Same lookup straight against the backend (for resources with no list proxy, e.g. gallery-albums). */
async function firstRowBackend(resource, extra = {}) {
  try {
    const { api, token } = await getBackendJwt();
    const res = await fetch(`${api}/api/${resource}?${q({ 'tenantId.equals': TENANT, size: 1, sort: 'id,desc', ...extra })}`, {
      headers: { Accept: 'application/json', 'X-Tenant-ID': TENANT, Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const arr = Array.isArray(data) ? data : data?.content || [];
    return arr[0] || null;
  } catch {
    return null;
  }
}

async function discover() {
  const [event, sponsor, focus, album, space, performer, director, exec, promo] = await Promise.all([
    firstRow('event-details'),
    firstRow('event-sponsors'),
    firstRow('focus-groups'),
    firstRowBackend('gallery-albums'),
    firstRow('facility-spaces'),
    firstRow('event-featured-performers'),
    firstRow('event-program-directors'),
    firstRow('executive-committee-team-members'),
    firstRow('promotion-email-templates', { 'eventId.specified': true }),
  ]);
  const ids = {
    event: event?.id ?? null,
    sponsor: sponsor?.id ?? null,
    focus: focus?.id ?? null,
    album: album?.id ?? null,
    space: space?.id ?? null,
    performer: performer?.id ?? null,
    performerEvent: performer?.event?.id ?? performer?.eventId ?? event?.id ?? null,
    director: director?.id ?? null,
    directorEvent: director?.event?.id ?? director?.eventId ?? event?.id ?? null,
    exec: exec?.id ?? null,
    promo: promo?.id ?? null,
    // The admin UI only uploads promotion images for templates tied to an event.
    promoEvent: promo?.eventId ?? promo?.event?.id ?? null,
  };
  console.log('[media-upload] Discovered IDs:', ids);
  return ids;
}

// ---------- sections ----------
function sections(ids) {
  const T = TENANT;
  const P = PROXY();
  const title = (s) => `${E2E_PREFIX} ${s}`;
  const list = [
    { name: 'Tenant logo', branding: true, url: () => `${P}/tenant-settings/upload/tenant-logo?tenantId=${T}` },
    { name: 'Tenant email header', branding: true, url: () => `${P}/tenant-settings/upload/email-header-image?tenantId=${T}` },
    { name: 'Facility rentals banner', branding: true, url: () => `${P}/tenant-settings/upload/facility-rentals-hero-image?tenantId=${T}` },
    { name: 'Default hero image', branding: true, url: () => `${P}/tenant-settings/upload/default-hero-image?tenantId=${T}` },
    { name: 'Facility space cover', need: ['space'], backend: true, url: () => `/api/facility-spaces/${ids.space}/upload/email-header-image` },
    { name: 'Event email header', need: ['event'], url: () => `${P}/event-medias/upload/email-header-image?${q({ eventId: ids.event, tenantId: T, title: title('Email Header') })}` },
    { name: 'Promotion email header', need: ['promo', 'promoEvent'], url: () => `${P}/event-medias/upload/promotional-email-header-image`, fields: () => ({ eventId: ids.promoEvent, promotionId: ids.promo, tenantId: T }) },
    { name: 'Promotion email footer', need: ['promo', 'promoEvent'], url: () => `${P}/event-medias/upload/promotional-email-footer-image`, fields: () => ({ eventId: ids.promoEvent, promotionId: ids.promo, tenantId: T }) },
    { name: 'Focus group cover', need: ['focus'], url: () => `${P}/event-medias/upload/focus-group-cover-image?${q({ focusGroupId: ids.focus, tenantId: T })}` },
    { name: 'Gallery album cover', need: ['album'], url: () => `${P}/event-medias/upload/gallery-album-cover-image?${q({ albumId: ids.album, tenantId: T })}` },
    { name: 'Sponsor logo', need: ['sponsor'], url: () => `${P}/event-medias/upload/sponsor?${q({ eventId: 0, entityId: ids.sponsor, imageType: 'logo', entityType: 'SPONSOR', isSponsorLogo: true, title: title('Sponsor logo'), tenantId: T, isPublic: true })}` },
    { name: 'Event sponsor poster', need: ['event', 'sponsor'], url: () => `${P}/event-medias/upload?${q({ eventId: ids.event, sponsorId: ids.sponsor, tenantId: T, isPublic: true, eventMediaType: 'gallery', title: title('Sponsor poster') })}` },
    { name: 'Performer portrait', need: ['performer', 'performerEvent'], url: () => `${P}/event-medias/upload?${q({ eventId: ids.performerEvent, entityId: ids.performer, entityType: 'FEATURED_PERFORMER', imageType: 'portrait', isFeaturedPerformerPortrait: true, title: title('Performer'), isPublic: true, tenantId: T })}` },
    { name: 'Program director photo', need: ['director', 'directorEvent'], url: () => `${P}/event-medias/upload?${q({ eventId: ids.directorEvent, entityId: ids.director, entityType: 'PROGRAM_DIRECTOR', imageType: 'photo', isProgramDirectorPhoto: true, title: title('Director'), isPublic: true, tenantId: T })}` },
    { name: 'Executive committee profile', need: ['exec'], url: () => `${P}/event-medias/upload?${q({ eventId: 0, executiveTeamMemberID: ids.exec, isTeamMemberProfileImage: true, isPublic: true, title: title('Exec profile'), tenantId: T })}` },
    { name: 'Agenda / event image', need: ['event'], url: () => `${P}/event-medias/upload?${q({ eventId: ids.event, title: title('Agenda image'), tenantId: T, isPublic: true })}` },
    { name: 'Tournament image', url: () => `${P}/tenant-tournaments/upload/image?${q({ tenantId: T, kind: 'hero' })}` },
  ];
  return list;
}

// ---------- main ----------
async function main() {
  TENANT = assertDemoTenant();
  const auth = loadAuthJson();
  BASE = await resolveReachableBaseUrl(resolveBaseUrl(auth?.baseUrl || DEFAULT_E2E_BASE_URL));
  await assertAppReachable(BASE);
  console.log(`[media-upload] base=${BASE} tenant=${TENANT} mode=${isQuick ? 'quick' : 'full'} bigVideo=${bigVideo}`);

  const tracker = new CoverageTracker('media-upload-limits');
  const record = (p, status, message, durationMs = 0, meta = {}) => {
    console.log(`  ${status === 'pass' ? '✓' : status === 'skip' ? '–' : '✗'} ${p}${message ? ` — ${message}` : ''}`);
    tracker.record({ path: p, status, kind: 'api-upload', message, durationMs, meta });
  };
  const ok = (s) => s >= 200 && s < 300;

  // 1) Presign limits (cheap, no bytes uploaded)
  console.log('\n[media-upload] Presign limits');
  for (const [label, name, type, mb, expectOk] of [
    ['image at 240MB', 'e2e.png', 'image/png', IMAGE_MAX_MB, true],
    ['image at 241MB is rejected', 'e2e.png', 'image/png', IMAGE_MAX_MB + 1, false],
    ['video at 2.5GB', 'e2e.mp4', 'video/mp4', VIDEO_MAX_MB, true],
    ['video over 2.5GB is rejected', 'e2e.mp4', 'video/mp4', VIDEO_MAX_MB + 1, false],
    ['document over 240MB is rejected', 'e2e.pdf', 'application/pdf', IMAGE_MAX_MB + 1, false],
  ]) {
    const p = await presign(name, type, mb * MB);
    const passed = expectOk ? p.status === 200 : p.status === 400 && /larger than the/i.test(p.text);
    record(`presign: ${label}`, passed ? 'pass' : 'fail', passed ? '' : `HTTP ${p.status} ${brief(p.text)}`);
  }

  // 2) Every image section through the staged path
  const ids = await discover();
  for (const mb of IMAGE_SIZES_MB) {
    const buf = makePng(mb);
    console.log(`\n[media-upload] Staged image uploads at ${mb}MB`);
    for (const s of sections(ids)) {
      const label = `${s.name} (${mb}MB staged)`;
      if (s.branding && skipBranding) {
        record(label, 'skip', '--skip-branding');
        continue;
      }
      const missing = (s.need || []).filter((k) => ids[k] == null);
      if (missing.length) {
        record(label, 'skip', `no ${missing.join(', ')} for tenant ${TENANT}`);
        continue;
      }
      const t0 = Date.now();
      try {
        const ref = await stage(buf, `e2e_${s.name.replace(/\W+/g, '_').toLowerCase()}_${mb}mb.png`, 'image/png');
        const r = await postForm(s.url(), 'file', ref, { fields: s.fields ? s.fields() : {}, backend: !!s.backend });
        record(label, ok(r.status) ? 'pass' : 'fail', ok(r.status) ? '' : `HTTP ${r.status} ${brief(r.text)}`, Date.now() - t0);
      } catch (e) {
        record(label, 'fail', brief(e.message), Date.now() - t0);
      }
    }
  }

  // 3) Small non-staged multipart still works (getRawBody / raw proxies)
  console.log('\n[media-upload] Small non-staged uploads (1MB raw multipart)');
  const small = new Blob([makePng(1)], { type: 'image/png' });
  for (const s of sections(ids).filter((x) => ['Focus group cover', 'Gallery album cover', 'Sponsor logo', 'Agenda / event image'].includes(x.name))) {
    const label = `${s.name} (1MB raw)`;
    const missing = (s.need || []).filter((k) => ids[k] == null);
    if (missing.length) {
      record(label, 'skip', `no ${missing.join(', ')}`);
      continue;
    }
    const r = await postForm(s.url(), 'file', small, { fields: s.fields ? s.fields() : {} });
    record(label, ok(r.status) ? 'pass' : 'fail', ok(r.status) ? '' : `HTTP ${r.status} ${brief(r.text)}`);
  }

  // 4) Event media direct upload (presign -> S3 -> complete), image + video
  console.log('\n[media-upload] Event media direct upload');
  const directCases = isQuick
    ? [['image', 10], ['video', 40]]
    : [['image', 80], ['image', IMAGE_MAX_MB], ['video', 500], ...(bigVideo ? [['video', 2450]] : [])];
  if (bigVideo && isQuick) directCases.push(['video', 2450]);
  for (const [kind, mb] of directCases) {
    const label = `Event media direct ${kind} ${mb}MB`;
    if (ids.event == null) {
      record(label, 'skip', 'no event for tenant');
      continue;
    }
    const t0 = Date.now();
    try {
      const contentType = kind === 'video' ? 'video/mp4' : 'image/png';
      const fileName = `e2e_direct_${mb}mb.${kind === 'video' ? 'mp4' : 'png'}`;
      let body;
      let bytes;
      if (kind === 'video') {
        const f = makeBinFile(mb);
        bytes = f.bytes;
        body = Readable.toWeb(fs.createReadStream(f.file, { highWaterMark: 4 * MB }));
      } else {
        body = makePng(mb);
        bytes = body.length;
      }
      const p = await presign(fileName, contentType, bytes, ids.event);
      if (p.status !== 200) throw new Error(`presign ${p.status}: ${brief(p.text)}`);
      await putToS3(p.json, body, bytes);
      const tPut = Date.now();
      const c = await fetch(`${PROXY()}/event-medias/direct-upload/complete`, {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({
          tenantId: TENANT,
          eventId: ids.event,
          isPublic: false,
          files: [{ stagingKey: p.json.stagingKey, fileName, contentType: p.json.contentType, title: `${E2E_PREFIX} direct ${kind} ${mb}MB`, description: '' }],
        }),
      });
      const text = await c.text();
      const completeSec = (Date.now() - tPut) / 1000;
      let savedSize = null;
      try {
        savedSize = JSON.parse(text)?.[0]?.fileSize ?? null;
      } catch {
        /* ignore */
      }
      const sizeOk = savedSize == null || Number(savedSize) === bytes;
      const passed = ok(c.status) && sizeOk;
      record(
        label,
        passed ? 'pass' : 'fail',
        passed ? `complete ${completeSec.toFixed(1)}s` : `HTTP ${c.status} savedSize=${savedSize} ${brief(text)}`,
        Date.now() - t0,
        { completeSec, savedSize },
      );
    } catch (e) {
      record(label, 'fail', brief(e.message), Date.now() - t0);
    }
  }

  const s = tracker.summary();
  tracker.write();
  if (s.fail > 0) {
    console.error(`\n[media-upload] ${s.fail} check(s) failed.`);
    process.exit(1);
  }
  console.log(`\n[media-upload] All checks passed (${s.pass} pass, ${s.skip} skip).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
