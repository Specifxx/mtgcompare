// Judge capture: photographs both versions of a change, same page, same scroll, same clock, same coin tosses.
// usage: node capture.mjs <pairs.json> <base url> <out dir>
// pair: { id, date, views: [{ path, anchor?, open?, press? }], arms: [{ name, storage: {k:v}, attrs?: {} }, {...}] }
// The FIRST arm that shows `anchor` fixes the scroll for both arms, so nothing gives the new version away.
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.PW_FROM || import.meta.url)("playwright");
const [, , file, base, out] = process.argv;
const only = process.env.ONLY?.split(",");
const pairs = JSON.parse(readFileSync(file, "utf8")).filter((p) => !only || only.includes(p.id));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const SCREENS = { phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" }, desk: { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 } };
async function open(screen, pair, arm, view) {
  const ctx = await browser.newContext({ ...SCREENS[screen], locale: "en-US", timezoneId: "America/New_York" });
  const page = await ctx.newPage();
  if (pair.date) await page.clock.install({ time: new Date(pair.date) });
  await page.addInitScript(([storage]) => {
    let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    try { for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v); } catch {}
  }, [{ ...(pair.storage || {}), ...arm.storage }]);
  await page.goto(base + (arm.path ?? view.path), { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1200);
  if (arm.css) await page.addStyleTag({ content: arm.css });
  if (view.open) {
    const t = page.locator(view.open).nth(view.nth ?? 0);
    await t.scrollIntoViewIfNeeded();
    await t.click({ timeout: 15000 });
    await page.waitForTimeout(3000);
  }
  return { ctx, page };
}
// path "HAS:<text>" = the first in-stock product page (from /us and /us/deals) whose HTML holds that text
async function resolve(path) {
  if (!path.startsWith("HAS:")) return path;
  const text = path.slice(4), seen = new Set();
  for (const p of ["/us/deals", "/us"]) for (const m of (await (await fetch(base + p)).text()).matchAll(/href="(\/us\/p\/[^"#?]+)"/g)) seen.add(m[1]);
  for (const p of seen) if ((await (await fetch(base + p)).text()).includes(text)) { console.log("resolved", text, p); return p; }
  throw new Error("no page holds " + text);
}
const topOf = (page, sel) => page.evaluate((s) => { for (const e of document.querySelectorAll(s)) { const k = e.getClientRects().length ? e : [...e.querySelectorAll("*")].find((c) => c.getClientRects().length); if (k && getComputedStyle(k).visibility !== "hidden") return k.getBoundingClientRect().top + scrollY; } return null; }, sel);
for (const pair of pairs) for (const screen of Object.keys(SCREENS)) for (const [i, view] of pair.views.entries()) {
  try {
    view.path = await resolve(view.path);
    let y = 0;
    if (view.scroll) y = view.scroll[screen] ?? 0;
    if (view.anchor && !process.env.ARM) for (const arm of pair.arms) {
      const { ctx, page } = await open(screen, pair, arm, view);
      const t = await topOf(page, view.anchor);
      await ctx.close();
      if (t != null) { y = Math.max(0, Math.round(t - SCREENS[screen].viewport.height * 0.4)); break; }
      console.log("no anchor", pair.id, arm.name, screen);
    }
    // ARM=before: this build is one side only (two builds of the site, one per side)
    for (const arm of pair.arms.filter((a) => !process.env.ARM || a.name === process.env.ARM)) {
      const { ctx, page } = await open(screen, pair, arm, view);
      if (view.anchor || view.scroll) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(900); await page.evaluate((v) => scrollTo(0, v), y); }
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${out}/${pair.id}.${arm.name}.${screen}.${i}.jpg`, type: "jpeg", quality: 82 });
      console.log("shot", pair.id, arm.name, screen, i, y);
      await ctx.close();
    }
  } catch (e) { console.log("FAIL", pair.id, screen, i, String(e).slice(0, 300)); }
}
await browser.close();
