import fs from 'fs';
import path from 'path';

const files = [
  'src/app/admin/events/[id]/contacts/page.tsx',
  'src/app/admin/events/[id]/emails/page.tsx',
  'src/app/admin/events/[id]/program-directors/page.tsx',
  'src/app/admin/events/[id]/agenda/page.tsx',
  'src/app/admin/events/[id]/performers/page.tsx',
  'src/app/admin/events-analytics/[id]/contacts/page.tsx',
  'src/app/admin/events-analytics/[id]/emails/page.tsx',
  'src/app/admin/events-analytics/[id]/program-directors/page.tsx',
  'src/app/admin/events-analytics/[id]/performers/page.tsx',
];

const report = files.map((f) => {
  const t = fs.readFileSync(f, 'utf8');
  return {
    file: f,
    hasMobileCards: t.includes('AdminMobileCardList'),
    hasHiddenMdBlock: t.includes('hidden md:block'),
    hasMinWidth800: t.includes("minWidth: '800px'") || t.includes('minWidth: "800px"'),
  };
});

const outDir = path.join('scripts', '_verify_p2_shots');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'p2_admin_source_verify.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const bad = report.filter((r) => !r.hasMobileCards || !r.hasHiddenMdBlock || r.hasMinWidth800);
console.log(bad.length ? 'FAIL' : 'PASS source structure');
process.exit(bad.length ? 1 : 0);
