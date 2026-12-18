#!/usr/bin/env node

/**
 * Full E2E orchestrator for event-site-manager (platform admin).
 *
 * Steps (full):
 *   1. Generate route inventory
 *   2. Public dynamic demo smoke
 *   3. Admin comprehensive + dynamic (legacy) — skipped with --quick / --skip-legacy-admin
 *   4. Admin CRUD (scoped with ?tenant=)
 *   5. Inventory smoke: admin + public
 *
 * --quick runs: inventory → public dynamic → CRUD → ticket-sold readiness → media uploads → facility rentals → smoke admin → smoke public
 *   (does NOT run comprehensive-admin / admin-test-report.html)
 * --skip-ticket-sold skips the hard Add Sold Ticket / payment readiness suite
 * Media upload limits (240MB images / 2.5GB videos, S3 staging) runs in both modes:
 *   --quick → 10MB on every image uploader + 40MB video; full → 10MB + 80MB + 240MB + 500MB video
 *   --big-video adds a ~2.4GB video; --skip-branding skips tenant logo/header/hero uploads;
 *   --skip-media-uploads skips the suite
 * Facility Rentals (admin config + hub public booking + blackouts) runs in both modes:
 *   creates and deletes an [E2E] space; --skip-facilities skips it;
 *   --facility-tenant=<id> targets another tenant (e.g. kcnj_parsippany_8)
 *
 * Tenant: --tenant=<id> | TEST_TENANT_ID | E2E_TENANT_ID | auth.json.tenantId | tenant_demo_002
 *
 * Usage:
 *   node TestSprite/run-e2e-full.js --quick --tenant=tenant_demo_002 --port=3001
 *   npm run test:e2e:quick -- --tenant=tenant_demo_002 --port=3001
 *   (default base URL is http://localhost:3001; use --port=3000 if needed)
 */

import { spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  assertDemoTenant,
  resolveReachableBaseUrl,
  resolveBaseUrl,
  loadAuthJson,
  requireAuthJson,
  REPORTS_DIR,
  ensureDir,
  parseTenantCliArg,
  DEFAULT_E2E_BASE_URL,
  writeConsolidatedCoverageReport,
} from './lib/e2e-harness.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const skipCrud = args.includes('--skip-crud');
const skipLegacyAdmin = args.includes('--skip-legacy-admin') || args.includes('--quick');
const skipTicketSold = args.includes('--skip-ticket-sold');
const isQuick = args.includes('--quick');
const skipMediaUploads = args.includes('--skip-media-uploads');
const skipFacilities = args.includes('--skip-facilities');

function forwardArgs() {
  return args.filter(
    (a) =>
      a.startsWith('--base-url=') ||
      a.startsWith('--port=') ||
      a.startsWith('--tenant=')
  );
}

function run(label, scriptRel, extra = []) {
  console.log(`\n${'='.repeat(60)}\n▶ ${label}\n${'='.repeat(60)}`);
  const scriptPath = path.join(__dirname, scriptRel);
  const result = spawnSync(
    process.execPath,
    [scriptPath, ...extra, ...forwardArgs()],
    {
      stdio: 'inherit',
      cwd: ROOT,
      shell: false,
      // Child suites skip their own global rollup; it is written once at the end of this run.
      env: { ...process.env, E2E_AUTO_CONSOLIDATED: 'false' },
    }
  );
  const code = result.status ?? 1;
  return { label, code };
}

function printPlan(baseUrl, tenantId) {
  const mode = isQuick ? 'QUICK (--quick)' : skipLegacyAdmin ? 'FULL (legacy admin skipped)' : 'FULL';
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[e2e-full] Mode: ${mode}`);
  console.log(`[e2e-full] baseUrl: ${baseUrl}`);
  console.log(`[e2e-full] tenantId: ${tenantId}`);
  console.log(`[e2e-full] Planned steps:`);
  console.log(`  1. Generate route inventory`);
  console.log(`  2. Public dynamic demo`);
  if (!skipLegacyAdmin) {
    console.log(`  3. Admin comprehensive  → writes admin-tests/admin-test-report.html`);
    console.log(`  4. Admin dynamic events`);
  } else {
    console.log(`  — SKIP Admin comprehensive / dynamic (not part of --quick)`);
    console.log(`    (admin-test-report.html is from: npm run test:admin:all)`);
  }
  let step = skipLegacyAdmin ? 3 : 5;
  if (!skipCrud) {
    console.log(`  ${step}. Admin CRUD demo tenant`);
    step += 1;
  } else {
    console.log(`  — SKIP Admin CRUD`);
  }
  if (!skipTicketSold) {
    console.log(`  ${step}. Ticket sold + payment readiness (hard)`);
    step += 1;
  } else {
    console.log(`  — SKIP Ticket sold / payment readiness`);
  }
  if (!skipMediaUploads) {
    console.log(`  ${step}. Media upload limits (staged S3 uploads, ${isQuick ? '10MB images + 40MB video' : '10/80/240MB images + 500MB video'})`);
    step += 1;
  } else {
    console.log(`  — SKIP Media upload limits`);
  }
  if (!skipFacilities) {
    console.log(`  ${step}. Facility rentals (spaces, rates, blackouts, booking workflow, hub page)`);
    step += 1;
  } else {
    console.log(`  — SKIP Facility rentals`);
  }
  console.log(`  ${step}. Inventory smoke: admin`);
  console.log(`  ${step + 1}. Inventory smoke: public`);
  console.log(`  last. Global consolidated → coverage-global-latest.html`);
  console.log(`[e2e-full] Reports: TestSprite/reports/coverage-*.html (+ coverage-global-latest.html)`);
  console.log(`${'='.repeat(60)}\n`);
}

async function main() {
  ensureDir(REPORTS_DIR);
  const logPath = path.join(REPORTS_DIR, 'LOOP_LOG.md');
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(
      logPath,
      '# E2E Loop Log (event-site-manager)\n\nAppend-only progress for platform-admin E2E.\n',
      'utf8'
    );
  }

  const tenantId = assertDemoTenant();
  process.env.TEST_TENANT_ID = process.env.TEST_TENANT_ID || tenantId;
  process.env.E2E_TENANT_ID = process.env.E2E_TENANT_ID || tenantId;
  process.env.E2E_EXPECTED_TENANT = process.env.E2E_EXPECTED_TENANT || tenantId;

  const auth = loadAuthJson();
  requireAuthJson();
  const preferred = resolveBaseUrl(auth?.baseUrl || DEFAULT_E2E_BASE_URL);
  const baseUrl = await resolveReachableBaseUrl(preferred);

  printPlan(baseUrl, tenantId);

  const results = [];
  const started = new Date().toISOString();
  fs.appendFileSync(
    logPath,
    `\n# Full run started ${started}\n- baseUrl: ${baseUrl}\n- tenantId: ${tenantId}\n- mode: ${isQuick ? 'quick' : 'full'}\n- skipCrud: ${skipCrud} skipLegacyAdmin: ${skipLegacyAdmin} skipTicketSold: ${skipTicketSold} skipMediaUploads: ${skipMediaUploads} skipFacilities: ${skipFacilities}\n- cliTenant: ${parseTenantCliArg() || '(none)'}\n`,
    'utf8'
  );

  results.push(run('Generate inventory', 'tools/generate-route-inventory.js'));
  results.push(run('Public dynamic demo', 'sanity-tests/run-public-dynamic-demo-tests.js'));

  if (!skipLegacyAdmin) {
    results.push(run('Admin comprehensive', 'admin-tests/comprehensive-admin-test-suite.js'));
    results.push(run('Admin dynamic events', 'admin-tests/dynamic-event-test-suite.js'));
  }

  if (!skipCrud) {
    results.push(run('Admin CRUD demo tenant', 'admin-tests/admin-crud-demo-tenant-suite.js'));
  }

  if (!skipTicketSold) {
    results.push(
      run(
        'Ticket sold + payment readiness',
        'admin-tests/ticket-sold-payment-readiness-suite.js'
      )
    );
  }

  if (!skipMediaUploads) {
    const mediaArgs = [
      ...(isQuick ? ['--quick'] : []),
      ...args.filter((a) => a === '--big-video' || a === '--skip-branding'),
    ];
    results.push(run('Media upload limits', 'admin-tests/media-upload-limits-suite.js', mediaArgs));
  }

  if (!skipFacilities) {
    const facilityArgs = args.filter((a) => a.startsWith('--facility-tenant=') || a === '--skip-ui');
    results.push(run('Facility rentals', 'admin-tests/facilities-suite.js', facilityArgs));
  }

  results.push(
    run('Inventory smoke: admin', 'sanity-tests/run-inventory-smoke-crawl.js', ['--kind=admin'])
  );
  results.push(
    run('Inventory smoke: public', 'sanity-tests/run-inventory-smoke-crawl.js', ['--kind=public'])
  );

  console.log(`\n${'='.repeat(60)}\nE2E FULL SUMMARY\n${'='.repeat(60)}`);
  let failed = 0;
  for (const r of results) {
    const ok = r.code === 0;
    if (!ok) failed += 1;
    console.log(`  ${ok ? '✓' : '✗'} ${r.label} (exit ${r.code})`);
  }

  fs.appendFileSync(
    logPath,
    `\n## Full run finished ${new Date().toISOString()}\n` +
      results.map((r) => `- ${r.code === 0 ? 'PASS' : 'FAIL'} ${r.label} (${r.code})`).join('\n') +
      `\n`,
    'utf8'
  );

  try {
    const global = writeConsolidatedCoverageReport();
    if (global?.summary) {
      const t = global.summary;
      console.log(`\nGlobal totals (all suites): pass ${t.pass}, fail ${t.fail}, skip ${t.skip}, todo ${t.todo}`);
    }
  } catch (err) {
    console.warn(`[e2e-full] Consolidated report skipped: ${err.message || err}`);
  }

  if (failed > 0) {
    console.error(
      `\n${failed} suite(s) failed. See TestSprite/reports/ (coverage-global-latest.html).`
    );
    process.exit(1);
  }
  console.log('\nAll orchestrated suites completed successfully.');
  console.log('Open TestSprite/reports/coverage-global-latest.html for the global rollup.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
