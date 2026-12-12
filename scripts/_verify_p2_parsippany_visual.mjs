/**
 * Phase 2 follow-up visual verify via signed-in CDP browser (:9222).
 * Checks global catalogs + event-scoped lists at 360/768 for:
 * - no page-level x-scroll
 * - no empty rainbow right gap (scrollWidth ≈ clientWidth when table fits)
 * - cards@360 / table@768 when rows exist
 *
 * Usage: node scripts/_verify_p2_parsippany_visual.mjs
 */
import { chromium } from 'playwright';

const TENANT = 'kcnj_parsippany_8';
const EVENT_ID = process.env.P2_EVENT_ID || '82';
const BASE = 'http://localhost:3001';
const Q = `?tenant=${TENANT}`;

const GLOBAL = [
  `/admin/event-contacts${Q}`,
  `/admin/event-emails${Q}`,
  `/admin/event-sponsors${Q}`,
  `/admin/event-program-directors${Q}`,
  `/admin/event-featured-performers${Q}`,
];

const EVENT_SCOPED = [
  `/admin/events/${EVENT_ID}/contacts${Q}`,
  `/admin/events/${EVENT_ID}/emails${Q}`,
  `/admin/events/${EVENT_ID}/sponsors${Q}`,
  `/admin/events/${EVENT_ID}/program-directors${Q}`,
  `/admin/events/${EVENT_ID}/performers${Q}`,
  `/admin/events/${EVENT_ID}/agenda${Q}`,
];

const CDP = process.env.P2_CDP || 'http://127.0.0.1:9229';
const browser = await chromium.connectOverCDP(CDP);
console.log('CDP', CDP);
const pages = browser.contexts().flatMap((c) => c.pages());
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
  return page.evaluate((lbl) => {
    const de = document.documentElement;
    const body = document.body;
    const scrollWidth = Math.max(de.scrollWidth, body?.scrollWidth || 0);
    const clientWidth = de.clientWidth;
    const oxBlocked = (v) => v === 'hidden' || v === 'clip';
    const htmlOx = getComputedStyle(de).overflowX;
    const bodyOx = getComputedStyle(body).overflowX;
    let pageLevelXScroll = false;
    if (!oxBlocked(htmlOx) && !oxBlocked(bodyOx)) {
      pageLevelXScroll = scrollWidth > clientWidth + 1;
    } else {
      const prev = window.scrollX;
      window.scrollTo(prev + 80, window.scrollY);
      pageLevelXScroll = Math.abs(window.scrollX - prev) > 1;
      window.scrollTo(prev, window.scrollY);
    }
    const visible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };

    const articles = [...document.querySelectorAll('article')];
    const tables = [...document.querySelectorAll('table')];
    const scrollers = [
      ...document.querySelectorAll('.table-scroll-container'),
      ...document.querySelectorAll('[class*="overflow-x"]'),
    ];

    let emptyRainbowGap = false;
    let gapDetail = null;
    for (const sc of scrollers) {
      if (!visible(sc)) continue;
      const table = sc.querySelector('table');
      if (!table || !visible(table)) continue;
      const scStyle = getComputedStyle(sc);
      const overflowX = scStyle.overflowX;
      const scScroll = sc.scrollWidth;
      const scClient = sc.clientWidth;
      const tableWidth = table.getBoundingClientRect().width;
      // Empty gap: scrollbar track extends far beyond table content
      // (classic 100vw spacer symptom) OR forced scroll with little overflow
      const deadSpace = scScroll - Math.max(tableWidth, scClient);
      const hasForcedScroll = overflowX === 'scroll';
      const largeDeadSpace = deadSpace > 40;
      const unusedTrack = scScroll > scClient + 40 && tableWidth <= scClient + 2;
      if (largeDeadSpace || unusedTrack || (hasForcedScroll && tableWidth <= scClient + 2 && scScroll > scClient + 20)) {
        emptyRainbowGap = true;
        gapDetail = {
          overflowX,
          scScroll,
          scClient,
          tableWidth,
          deadSpace: Math.round(deadSpace),
        };
        break;
      }
    }

    const afterProbe = (() => {
      const el = document.querySelector('.table-scroll-container');
      if (!el) return null;
      const after = getComputedStyle(el, '::after');
      return {
        content: after.content,
        width: after.width,
        display: after.display,
      };
    })();

    return {
      label: lbl,
      path: location.pathname + location.search,
      innerWidth: window.innerWidth,
      scrollWidth,
      clientWidth,
      pageLevelXScroll,
      articleCount: articles.length,
      cardsVisible: articles.filter((a) => visible(a)).length,
      tableCount: tables.length,
      tableVisible: tables.some((t) => visible(t)),
      emptyRainbowGap,
      gapDetail,
      afterProbe,
      rowHint: (body?.innerText || '').match(/\b(\d+)\s+(contact|email|sponsor|director|performer|result)/i)?.[0] || '',
      signedInChrome:
        !!document.querySelector('[aria-label="User menu"]') ||
        /SUPER_ADMIN|ADMIN|Sign Out|Manage Events|Workspace/i.test(body?.innerText || ''),
      onSignIn: /sign-in/i.test(location.pathname),
      tenantBanner: /kcnj_parsippany_8|Parsippany/i.test(body?.innerText || ''),
    };
  }, label);
}

async function checkRoute(route) {
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(2000);

  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(800);
  const d360 = await probe(`${route}@360`);

  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(800);
  const d768 = await probe(`${route}@768`);

  const fail360 = d360.onSignIn || d360.pageLevelXScroll;
  const fail768 =
    d768.onSignIn || d768.pageLevelXScroll || d768.emptyRainbowGap;

  const pass = !fail360 && !fail768;
  console.log(
    pass ? 'PASS' : 'FAIL',
    route,
    '| 360 xScroll=',
    d360.pageLevelXScroll,
    'cards=',
    d360.cardsVisible,
    'table=',
    d360.tableVisible,
    '| 768 xScroll=',
    d768.pageLevelXScroll,
    'table=',
    d768.tableVisible,
    'emptyGap=',
    d768.emptyRainbowGap,
    d768.gapDetail ? JSON.stringify(d768.gapDetail) : '',
    'after=',
    d768.afterProbe ? JSON.stringify(d768.afterProbe) : 'n/a',
    'signedIn=',
    d768.signedInChrome
  );
  return { route, d360, d768, pass };
}

console.log('\n=== GLOBAL CATALOGS ===');
const globalResults = [];
for (const route of GLOBAL) {
  globalResults.push(await checkRoute(route));
}

console.log('\n=== EVENT-SCOPED ===');
const eventResults = [];
for (const route of EVENT_SCOPED) {
  eventResults.push(await checkRoute(route));
}

const all = [...globalResults, ...eventResults];
const fails = all.filter((r) => !r.pass);
const signedIn = all.some((r) => r.d768.signedInChrome && !r.d768.onSignIn);
const gaps = all.filter((r) => r.d768.emptyRainbowGap);

console.log('\n=== FINAL ===');
console.log('signedInSession', signedIn);
console.log('total', all.length, 'pass', all.length - fails.length, 'fail', fails.length);
console.log('emptyRainbowGapFails', gaps.length);
if (fails.length) {
  console.log(
    'FAILS',
    fails.map((r) => ({
      route: r.route,
      x360: r.d360.pageLevelXScroll,
      x768: r.d768.pageLevelXScroll,
      gap: r.d768.emptyRainbowGap,
      signIn: r.d768.onSignIn,
    }))
  );
}

// Don't close browser — leave signed-in session intact
process.exit(!signedIn ? 2 : fails.length ? 1 : 0);
