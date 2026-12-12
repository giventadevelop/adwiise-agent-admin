import fs from 'fs';
import path from 'path';

const roots = [
  'src/app/admin/events/[id]/sponsors',
  'src/app/admin/events-analytics/[id]/sponsors',
  'src/app/admin/tournaments',
  'src/app/admin/news-advertisements',
  'src/app/admin/batch-jobs',
  'src/app/admin/satellite-domains',
  'src/app/admin/event-contacts',
  'src/app/admin/event-emails',
  'src/app/admin/event-sponsors',
  'src/app/admin/event-program-directors',
  'src/app/admin/featured-performers',
];

function walk(p) {
  try {
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      return fs.readdirSync(p).flatMap((f) => walk(path.join(p, f)));
    }
    return [p];
  } catch {
    return [];
  }
}

const files = roots
  .flatMap((p) => walk(p))
  .filter((f) => /\.(tsx|ts)$/.test(f));

const rows = [];
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  if (!t.includes('AdminMobileCardList') && !t.includes('md:hidden')) continue;
  rows.push({
    file: f.replace(/\\/g, '/'),
    hasMobileCards: t.includes('AdminMobileCardList'),
    hasHiddenMdBlock:
      t.includes('hidden md:block') || t.includes('hidden\nmd:block'),
    hasMinWidth800:
      /minWidth\s*:\s*['"]800/.test(t) || t.includes('min-w-[800'),
  });
}

console.log(JSON.stringify(rows, null, 2));
const bad = rows.filter((r) => !r.hasMobileCards || r.hasMinWidth800);
if (bad.length) {
  console.error('FAIL', bad);
  process.exit(1);
}
console.log('PASS batch-c/global card structure');
