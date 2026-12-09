const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto("http://localhost:3001/t/kcnj_parsippany_8/facilities", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(3000);
  const burger = await page.evaluate(() => {
    const btn = document.querySelector(".header-hamburger");
    if (!btn) return { ok: false, reason: "no hamburger" };
    const lines = [...btn.querySelectorAll(".header-hamburger-line")];
    const widths = lines.map((l) => Math.round(l.getBoundingClientRect().width * 10) / 10);
    return {
      ok: lines.length === 3 && widths.every((w) => w >= 18) && Math.max(...widths) - Math.min(...widths) < 1,
      widths,
      lineCount: lines.length,
    };
  });
  console.log("burger=" + JSON.stringify(burger));
  await page.evaluate(() => {
    const spaces = document.querySelector(".sf-fr-spaces");
    if (spaces) { spaces.classList.add("is-confirm-hidden"); spaces.hidden = true; }
    const request = document.querySelector(".sf-fr-request");
    if (request) {
      request.innerHTML = `<div class="sf-card sf-fr-success sf-fr-confirm"><div class="sf-fr-confirm-hero"><div class="sf-fr-confirm-hero-copy"><h2 class="sf-section-heading">Request sent</h2></div></div><div class="sf-fr-confirm-body"><section class="sf-fr-confirm-group sf-fr-confirm-group--booking"><dl class="sf-fr-confirm-facts"><div class="sf-fr-confirm-fact sf-fr-confirm-fact--when"><dt>When</dt><dd><span class="sf-fr-confirm-when-start">Sunday, Dec 6, 2026 · 8:30 AM</span><span class="sf-fr-confirm-when-sep">→</span><span class="sf-fr-confirm-when-end">Sunday, Dec 6, 2026 · 9:30 AM</span></dd></div></dl></section></div><div class="sf-fr-confirm-actions"><button class="sf-button sf-fr-confirm-again">Send another request</button></div></div>`;
    }
  });
  const mobile = await page.evaluate(() => {
    const spacesEl = document.querySelector(".sf-fr-spaces");
    const spacesHidden = !spacesEl || spacesEl.hidden || getComputedStyle(spacesEl).display === "none";
    const overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    const when = document.querySelector(".sf-fr-confirm-fact--when dd")?.textContent || "";
    return { spacesHidden, overflowX, whenHasWeekday: /Sunday/.test(when), whenHasAmPm: /AM|PM/.test(when) };
  });
  console.log("mobile=" + JSON.stringify(mobile));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
