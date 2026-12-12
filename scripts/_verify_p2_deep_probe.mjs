import { chromium } from 'playwright';

const CDP = process.env.P2_CDP || 'http://127.0.0.1:9229';
const browser = await chromium.connectOverCDP(CDP);
const page =
  browser.contexts().flatMap((c) => c.pages()).find((p) => /localhost:3001/i.test(p.url())) ||
  browser.contexts()[0].pages()[0];

const routes = [
  '/admin/event-contacts?tenant=kcnj_parsippany_8',
  '/admin/event-sponsors?tenant=kcnj_parsippany_8',
  '/admin/event-featured-performers?tenant=kcnj_parsippany_8',
  '/admin/events/82/contacts?tenant=kcnj_parsippany_8',
  '/admin/events/82/sponsors?tenant=kcnj_parsippany_8',
  '/admin/events/82/agenda?tenant=kcnj_parsippany_8',
];

async function deep(label) {
  return page.evaluate((lbl) => {
    const visible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const tables = [...document.querySelectorAll('table')];
    const articles = [...document.querySelectorAll('article')];
    const scrollers = [...document.querySelectorAll('.table-scroll-container')];
    const de = document.documentElement;
    const probes = scrollers.map((sc) => {
      const table = sc.querySelector('table');
      const after = getComputedStyle(sc, '::after');
      return {
        overflowX: getComputedStyle(sc).overflowX,
        scScroll: sc.scrollWidth,
        scClient: sc.clientWidth,
        tableW: table ? Math.round(table.getBoundingClientRect().width) : 0,
        afterWidth: after.width,
        afterContent: after.content,
        afterDisplay: after.display,
        visible: visible(sc),
      };
    });
    return {
      label: lbl,
      path: location.pathname + location.search,
      innerWidth: window.innerWidth,
      pageXScroll: Math.max(de.scrollWidth, document.body.scrollWidth) > de.clientWidth + 1,
      tables: tables.length,
      tableVisible: tables.some((t) => visible(t)),
      tableRows: tables.reduce((n, t) => n + t.querySelectorAll('tbody tr').length, 0),
      articles: articles.length,
      cardsVisible: articles.filter((a) => visible(a)).length,
      scrollerCount: scrollers.length,
      probes,
      bodyHit: (document.body?.innerText || '').match(/Showing .+ of \d+|No .+ found|UPLOADTEST|Maya Joseph|Garden State/i)?.[0] || '',
      signedIn: !!document.querySelector('[aria-label="User menu"]'),
    };
  }, label);
}

const out = [];
for (const route of routes) {
  await page.goto('http://localhost:3001' + route, {
    waitUntil: 'networkidle',
    timeout: 90000,
  });
  await page.waitForTimeout(2500);

  await page.setViewportSize({ width: 360, height: 900 });
  await page.waitForTimeout(900);
  const d360 = await deep(route + '@360');

  await page.setViewportSize({ width: 768, height: 1000 });
  await page.waitForTimeout(900);
  const d768 = await deep(route + '@768');

  const gap =
    d768.probes.some(
      (p) =>
        p.afterWidth === '100vw' ||
        (p.scScroll > p.scClient + 40 && p.tableW <= p.scClient + 2)
    ) || false;

  const ok =
    d360.signedIn &&
    !d360.pageXScroll &&
    !d768.pageXScroll &&
    !gap &&
    (d768.tableVisible || d768.cardsVisible > 0 || /No .+ found/i.test(d768.bodyHit)) &&
    (d360.cardsVisible > 0 || d360.tableVisible || /No .+ found/i.test(d360.bodyHit) || d360.articles > 0);

  console.log(
    ok ? 'PASS' : 'WARN',
    route,
    '|360 cards',
    d360.cardsVisible,
    'table',
    d360.tableVisible,
    'rows',
    d360.tableRows,
    'hit',
    d360.bodyHit,
    '|768 table',
    d768.tableVisible,
    'rows',
    d768.tableRows,
    'scrollers',
    d768.scrollerCount,
    'gap',
    gap,
    'probes',
    JSON.stringify(d768.probes),
    'hit',
    d768.bodyHit
  );
  out.push({ route, ok, d360, d768, gap });
}

const fails = out.filter((r) => !r.ok);
console.log('FINAL', { total: out.length, pass: out.length - fails.length, fail: fails.length });
process.exit(fails.length ? 1 : 0);
