import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE = process.env.VERIFY_BASE_URL || 'http://localhost:3001';
const OUT = path.join(process.cwd(), 'scripts', '_verify_p2_shots');
fs.mkdirSync(OUT, { recursive: true });

const WIDTHS = [360, 390, 768];

async function measure(page, name) {
  const metrics = await page.evaluate(() => {
    const de = document.documentElement;
    const body = document.body;
    const scrollWidth = Math.max(de.scrollWidth, body?.scrollWidth || 0);
    const clientWidth = de.clientWidth;
    const cards = document.querySelectorAll('.md\\:hidden, [class*="md:hidden"]').length;
    const hasMobileCards = !!document.querySelector('article.rounded-xl.border-2');
    const tablesVisible = Array.from(document.querySelectorAll('table')).some((t) => {
      const style = window.getComputedStyle(t.closest('div') || t);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
    return {
      innerWidth: window.innerWidth,
      clientWidth,
      scrollWidth,
      pageLevelXScroll: scrollWidth > clientWidth + 1,
      path: location.pathname,
      title: document.title,
      hasMobileCards,
      tablesVisible,
      bodyTextSample: (body?.innerText || '').slice(0, 80),
    };
  });
  const shot = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  return { name, ...metrics, shot };
}

async function main() {
  // Discover an event id from public manage/events list if possible
  let eventId = process.env.VERIFY_EVENT_ID || '';
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  if (!eventId) {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto(`${BASE}/admin/manage-events`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    const href = await page.evaluate(() => {
      const a = document.querySelector('a[href*="/admin/events/"]');
      return a?.getAttribute('href') || '';
    });
    const m = href.match(/\/admin\/events\/(\d+)/);
    if (m) eventId = m[1];
  }

  const routes = [
    { key: 'gallery', path: '/gallery' },
    { key: 'membership', path: '/membership' },
    { key: 'get-started', path: '/get-started' },
    { key: 'about', path: '/about' },
  ];

  if (eventId) {
    routes.push(
      { key: 'contacts', path: `/admin/events/${eventId}/contacts` },
      { key: 'emails', path: `/admin/events/${eventId}/emails` },
      { key: 'program-directors', path: `/admin/events/${eventId}/program-directors` },
      { key: 'agenda', path: `/admin/events/${eventId}/agenda` },
      { key: 'performers', path: `/admin/events/${eventId}/performers` },
    );
  }

  const results = [];
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const r of routes) {
      await page.goto(`${BASE}${r.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(1500);
      results.push(await measure(page, `${r.key}_${w}`));
    }
  }

  const outFile = path.join(OUT, 'p2_results.json');
  fs.writeFileSync(outFile, JSON.stringify({ eventId, results }, null, 2));
  console.log(JSON.stringify({ eventId, results }, null, 2));
  await browser.close();

  const failures = results.filter((r) => r.pageLevelXScroll);
  if (failures.length) {
    console.error('X-SCROLL FAILURES:', failures.map((f) => f.name).join(', '));
    process.exitCode = 1;
  } else {
    console.log('All checked pages: no page-level x-scroll');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
