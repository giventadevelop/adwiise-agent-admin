import { chromium } from 'playwright';

const ROUTES = [
  '/admin/manage-events',
  '/admin/event-contacts',
  '/admin/event-emails',
  '/admin/event-sponsors',
  '/admin/tournaments',
  '/admin/news-advertisements',
  '/admin/batch-jobs',
  '/admin/satellite-domains',
];

const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
const contexts = browser.contexts();
console.log('contexts', contexts.length);

const pages = contexts.flatMap((c) => c.pages());
for (const p of pages) {
  console.log('PAGE', await p.title().catch(() => '?'), p.url());
}

let page =
  pages.find((p) => /localhost:3001/i.test(p.url()) && !/sign-in/i.test(p.url())) ||
  pages.find((p) => /localhost:3001/i.test(p.url())) ||
  pages[0];

if (!page) {
  console.log('FAIL no page on CDP');
  process.exit(1);
}

console.log('USING', page.url());

async function probe(label) {
  const data = await page.evaluate(() => {
    const de = document.documentElement;
    const body = document.body;
    const scrollWidth = Math.max(de.scrollWidth, body?.scrollWidth || 0);
    const clientWidth = de.clientWidth;
    const articles = [...document.querySelectorAll('article')];
    const mobileHost = document.querySelector('.md\\:hidden');
    const desktopHost = document.querySelector('.hidden.md\\:block, [class*="hidden"][class*="md:block"]');
    const tables = [...document.querySelectorAll('table')];
    const visible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const cardsVisible = articles.filter((a) => visible(a)).length;
    const tableVisible = tables.some((t) => visible(t.closest('div') || t));
    const sampleCards = articles.slice(0, 3).map((a) =>
      (a.innerText || '').slice(0, 120).replace(/\s+/g, ' ')
    );
    return {
      path: location.pathname,
      title: document.title,
      h1: document.querySelector('h1,h2')?.innerText?.slice(0, 80) || '',
      innerWidth: window.innerWidth,
      scrollWidth,
      clientWidth,
      pageLevelXScroll: scrollWidth > clientWidth + 1,
      articleCount: articles.length,
      cardsVisible,
      tableCount: tables.length,
      tableVisible,
      mobileHostPresent: !!mobileHost,
      mobileHostVisible: visible(mobileHost),
      desktopHostPresent: !!desktopHost,
      desktopHostVisible: visible(desktopHost),
      sampleCards,
      onSignIn: /sign-in/i.test(location.pathname),
      signedInChrome:
        !!document.querySelector('[aria-label="User menu"], img[alt*="profile" i]') ||
        /SUPER_ADMIN|ADMIN|Sign Out|Manage Events/i.test(body?.innerText || ''),
    };
  });
  console.log(JSON.stringify({ label, ...data }, null, 2));
  return data;
}

async function checkRoute(route) {
  await page.goto('http://localhost:3001' + route, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await page.waitForTimeout(1800);

  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(700);
  const d360 = await probe(`${route}@360`);

  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(700);
  const d768 = await probe(`${route}@768`);

  const ok360 =
    !d360.onSignIn &&
    !d360.pageLevelXScroll &&
    (d360.cardsVisible > 0 || d360.mobileHostVisible || /No .+ found|empty/i.test(d360.h1 + d360.sampleCards.join(' ')));
  const ok768 = !d768.onSignIn && !d768.pageLevelXScroll;

  console.log(
    'SUMMARY',
    route,
    'signedIn=',
    d360.signedInChrome,
    '360:xScroll=',
    d360.pageLevelXScroll,
    'cards=',
    d360.cardsVisible,
    'mobileVis=',
    d360.mobileHostVisible,
    'tableVis=',
    d360.tableVisible,
    '| 768:xScroll=',
    d768.pageLevelXScroll,
    'cards=',
    d768.cardsVisible,
    'tableVis=',
    d768.tableVisible,
    'mobileVis=',
    d768.mobileHostVisible
  );

  return { route, d360, d768, ok360, ok768 };
}

const results = [];
for (const route of ROUTES) {
  results.push(await checkRoute(route));
}

const signedIn = results.some((r) => r.d360.signedInChrome && !r.d360.onSignIn);
const anySignIn = results.every((r) => r.d360.onSignIn);
const xScrollFails = results.filter((r) => r.d360.pageLevelXScroll || r.d768.pageLevelXScroll);

console.log('\n=== FINAL ===');
console.log('signedInSession', signedIn);
console.log('allRedirectedSignIn', anySignIn);
console.log('xScrollFailCount', xScrollFails.length);
if (xScrollFails.length) {
  console.log(
    'xScrollFails',
    xScrollFails.map((r) => r.route)
  );
}

await browser.close();
process.exit(anySignIn ? 2 : xScrollFails.length ? 1 : 0);
