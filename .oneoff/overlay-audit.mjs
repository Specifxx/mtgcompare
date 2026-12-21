// One-off live audit: does any site show a blocking overlay, countdown or scroll lock?
import { chromium, devices } from "playwright";
const SITES = {
  mtg: ["https://mtgcompare.app/", "https://mtgcompare.app/us/sealed"],
  rift: ["https://riftcompare.com/", "https://riftcompare.com/sealed"],
  dex: ["https://dexcompare.io/", "https://dexcompare.io/us/sealed"],
  op: ["https://opcompare.app/"],
  tcgp: ["https://tcgprices.app/"],
};
const WAIT = Number(process.env.WAIT_MS || 90000);
const probe = () => {
  const vw = innerWidth, vh = innerHeight, out = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" && cs.position !== "sticky") continue;
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) continue;
    const r = el.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)), h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    const cover = (w * h) / (vw * vh);
    if (cover > 0.25) out.push({ tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 80), cover: +cover.toFixed(2), text: (el.innerText || "").slice(0, 80).replace(/\s+/g, " ") });
  }
  const dialogs = [...document.querySelectorAll("dialog[open],[role=dialog],[aria-modal=true]")].filter((d) => d.getBoundingClientRect().height > 0).map((d) => (d.innerText || "").slice(0, 80).replace(/\s+/g, " "));
  const lock = [document.documentElement, document.body].some((e) => getComputedStyle(e).overflow === "hidden" || getComputedStyle(e).overflowY === "hidden");
  const txt = document.body.innerText;
  const countdown = /(close|skip|continue)\s+in\s+\d|\b\d\s*s(ec(onds?)?)?\b.*(close|skip)/i.test(txt);
  const scrollable = document.documentElement.scrollHeight > innerHeight;
  return { big: out, dialogs, lock, countdown, scrollable, links: document.querySelectorAll("a[href]").length };
};
const results = [];
const browser = await chromium.launch();
for (const [dev, opts] of [["phone", devices["iPhone 13"]], ["desktop", { viewport: { width: 1366, height: 860 } }]]) {
  for (const [site, urls] of Object.entries(SITES).filter(([k]) => !process.env.SITE || k === process.env.SITE)) {
    for (const visit of ["fresh", "returning"]) {
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      const row = { site, dev, visit, steps: [] };
      try {
        if (visit === "returning") { await page.goto(urls[0], { waitUntil: "domcontentloaded", timeout: 45000 }); await page.waitForTimeout(4000); }
        const deep = urls[urls.length - 1];
        await page.goto(deep, { waitUntil: "domcontentloaded", timeout: 45000 });
        let waited = 0;
        for (const t of [3000, 15000, WAIT]) { await page.waitForTimeout(t - waited); waited = t; row.steps.push({ at: `deep+${t / 1000}s`, ...(await page.evaluate(probe)) }); }
        // click through internal links, then back / forward
        for (let i = 0; i < 3; i++) {
          const href = await page.evaluate(() => { const a = [...document.querySelectorAll("main a[href^='/'], a[href^='/']")].map((x) => x.getAttribute("href")).filter((h) => h && h.length > 2 && !h.includes("#")); return a[Math.floor(a.length / 2) + 0] || null; });
          if (!href) break;
          await page.goto(new URL(href, page.url()).toString(), { waitUntil: "domcontentloaded", timeout: 45000 });
          await page.waitForTimeout(8000);
          row.steps.push({ at: `nav${i + 1} ${href}`, ...(await page.evaluate(probe)) });
        }
        await page.goBack({ timeout: 30000 }).catch(() => {}); await page.waitForTimeout(6000); row.steps.push({ at: "back", ...(await page.evaluate(probe)) });
        await page.goForward({ timeout: 30000 }).catch(() => {}); await page.waitForTimeout(6000); row.steps.push({ at: "forward", ...(await page.evaluate(probe)) });
        // can the page scroll?
        await page.mouse.wheel(0, 1500); await page.waitForTimeout(800);
        row.scrolledY = await page.evaluate(() => scrollY);
      } catch (e) { row.error = String(e).slice(0, 200); }
      results.push(row);
      const bad = row.steps.filter((s) => s.big.length || s.dialogs.length || s.lock || s.countdown);
      console.log(`${site} ${dev} ${visit}: ${row.error ? "ERROR " + row.error : bad.length ? "FLAGGED" : "clean"} scrolledY=${row.scrolledY}`);
      for (const s of bad) console.log("   ", JSON.stringify(s));
      await ctx.close();
    }
  }
}
await browser.close();
const fs = await import("node:fs"); fs.writeFileSync(`overlay-audit-${process.env.SITE||"all"}.json`, JSON.stringify(results, null, 1));
