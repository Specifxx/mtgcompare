import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// The test kit (lib/xp.ts, DECISIONS.md "The test kit", 2026-12-03): coins tossed before first paint, every arm in the server HTML,
// one `xp` event with k "<test>:<arm>:<stage>", each stage once a visit, a return counted once within 14 days.
const local = new Map<string, string>();
const session = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.window = {
  localStorage: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => void local.set(k, v) },
  sessionStorage: { getItem: (k: string) => session.get(k) ?? null, setItem: (k: string, v: string) => void session.set(k, v) },
};

test("every test has two or three arms, a new id, a start before its end, and runs 14 days at most", async () => {
  const { XP_TESTS } = await import("../src/lib/xp");
  const ids = new Set<string>();
  for (const t of XP_TESTS) {
    assert.ok(t.arms.length === 2 || t.arms.length === 3, `${t.id}: ${t.arms.length} arms`);
    assert.equal(new Set(t.arms).size, t.arms.length);
    assert.ok(!ids.has(t.id), `duplicate id ${t.id}`);
    ids.add(t.id);
    const days = (Date.parse(t.end) - Date.parse(t.start)) / 864e5;
    assert.ok(days > 0 && days <= 14, `${t.id}: ${days} days`);
  }
});

test("the boot script tosses a fair, sticky coin and draws only the visitor's arm", async () => {
  const { XP_BOOT_SCRIPT, XP_TESTS } = await import("../src/lib/xp");
  const t = XP_TESTS[0];
  const inside = Date.parse(t.start) + 3600e3;
  let second = 0;
  for (let i = 0; i < 2000; i++) {
    const ls = new Map<string, string>();
    const styles: string[] = [];
    const ctx = {
      Date: { now: () => inside },
      Math,
      localStorage: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) },
      document: { createElement: () => ({ setAttribute() {}, textContent: "" }), head: { appendChild: (s: { textContent: string }) => styles.push(s.textContent) } },
    };
    runInNewContext(XP_BOOT_SCRIPT, ctx);
    const arm = ls.get(`xp-${t.id}`);
    assert.ok(t.arms.includes(arm as string));
    if (arm === t.arms[1]) second++;
    assert.ok(styles[0].includes(`[data-xps="${t.id}-${arm}"]{display:contents!important}`));
    // run again: the same arm
    runInNewContext(XP_BOOT_SCRIPT, ctx);
    assert.equal(ls.get(`xp-${t.id}`), arm);
  }
  assert.ok(second > 880 && second < 1120, `split ${second}/2000`);
  // outside every test's dates: no coin, no CSS (the control as the server drew it)
  const ls = new Map<string, string>();
  let appended = 0;
  runInNewContext(XP_BOOT_SCRIPT, {
    Date: { now: () => Math.max(...XP_TESTS.map((x) => Date.parse(x.end))) + 1 },
    Math,
    localStorage: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) },
    document: { createElement: () => ({ setAttribute() {} }), head: { appendChild: () => appended++ } },
  });
  assert.equal(ls.size, 0);
  assert.equal(appended, 0);
});

test("xpCss shows the assigned arm and hides the other", async () => {
  const { xpCss, XP_TESTS } = await import("../src/lib/xp");
  const t = XP_TESTS[0];
  const css = xpCss({ [t.id]: t.arms[1] });
  assert.ok(css.includes(`[data-xps="${t.id}-${t.arms[1]}"]{display:contents!important}`));
  assert.ok(css.includes(`[data-xps="${t.id}-${t.arms[0]}"]{display:none!important}`));
});

test("a buy click's goals: buy always, paid for the networks, tcg and ebay by name", async () => {
  const { buyStages } = await import("../src/lib/xp");
  assert.deepEqual(buyStages("Card Kingdom"), ["buy"]);
  assert.deepEqual(buyStages("TCGplayer"), ["buy", "paid", "tcg"]);
  assert.deepEqual(buyStages("eBay US"), ["buy", "paid", "ebay"]);
  assert.deepEqual(buyStages("Amazon AU"), ["buy", "paid"]);
  assert.deepEqual(buyStages("Awin store", true), ["buy", "paid"]);
});

test("a return counts once, on a later day, within 14 days of the first exposure", async () => {
  const { dueBack } = await import("../src/lib/xp");
  assert.deepEqual(dueBack({ r1: "2026-12-05" }, "2026-12-05"), []);
  assert.deepEqual(dueBack({ r1: "2026-12-05" }, "2026-12-06"), ["r1"]);
  assert.deepEqual(dueBack({ r1: "2026-12-05" }, "2026-12-19"), ["r1"]);
  assert.deepEqual(dueBack({ r1: "2026-12-05" }, "2026-12-20"), []);
  assert.deepEqual(dueBack({ r1: "2026-12-05|1" }, "2026-12-06"), []);
});

test("stages are sent once a visit, only for tests the visit saw, and a return once", async () => {
  const { XP_TESTS, xpSeen, xpBuy, xpReturn } = await import("../src/lib/xp");
  const r1 = XP_TESTS.find((x) => x.id === "r1")!;
  const now = Date.parse(r1.start) + 3600e3;
  xpBuy("TCGplayer", false, now); // no test seen yet this visit: nothing
  assert.equal(session.get("xp-v"), undefined);
  local.set("xp-r1", "on");
  xpSeen("r1", now);
  xpSeen("r1", now);
  assert.deepEqual(JSON.parse(session.get("xp-v") ?? "{}").seen, ["r1"]);
  assert.equal(JSON.parse(local.get("xp-x") ?? "{}").r1, "2026-12-08");
  xpBuy("TCGplayer", false, now);
  xpBuy("TCGplayer", false, now);
  assert.deepEqual(JSON.parse(session.get("xp-v") ?? "{}").sent.sort(), ["r1:buy", "r1:paid", "r1:seen", "r1:tcg"]);
  session.clear();
  xpReturn(now + 864e5);
  assert.equal(JSON.parse(local.get("xp-x") ?? "{}").r1, "2026-12-08|1");
});

test("the root layout runs the boot script in <head> and mounts XpRoot; the product page draws every arm", () => {
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /__html: XP_BOOT_SCRIPT/);
  assert.match(layout, /<XpRoot \/>/);
  const page = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
  for (const id of ["r1", "t1"]) assert.match(page, new RegExp(`<XpSeen id="${id}" />`));
  // g1 stopped 11 Dec 2026 (arm b lost by 55%): only today's words remain, nothing counted.
  assert.doesNotMatch(page, /<XpSeen id="g1" \/>|<XpShow id="g1"/);
  const tr = readFileSync(new URL("../src/lib/track.ts", import.meta.url), "utf8");
  assert.match(tr, /"xp",/);
});

test("the boot script makes Vercel's event queue before anything else runs, so an exposure sent on load is never dropped", async () => {
  // 5-7 Dec: `seen` fired in a page component's effect before the analytics component had made window.va, so the event was dropped
  // (and marked sent): 9 exposures against 83 buy clicks. The queue is the one @vercel/analytics makes itself (initQueue).
  const { XP_BOOT_SCRIPT } = await import("../src/lib/xp");
  const win: Record<string, unknown> = {};
  runInNewContext(XP_BOOT_SCRIPT, { window: win, Date: { now: () => 0 }, Math, localStorage: { getItem: () => null, setItem() {} }, document: { createElement: () => ({ setAttribute() {} }), head: { appendChild() {} } } });
  (win.va as (...a: unknown[]) => void)("event", { name: "xp" });
  assert.equal(JSON.stringify(win.vaq), JSON.stringify([["event", { name: "xp" }]]));
});

test("h1 won and shipped (11 Dec 2026): every in-stock tile carries View deals, no test; s1 wraps the sold-listings link", () => {
  const grid = readFileSync(new URL("../src/components/ProductGrid.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(grid, /<XpSeen id="h1"/);
  const card = readFileSync(new URL("../src/components/ProductCard.tsx", import.meta.url), "utf8");
  assert.match(card, /\{open && <span className="btn-primary mt-2 flex w-full py-1.5">View deals<\/span>\}/);
  assert.doesNotMatch(card, /XpShow id="h1"/);
  const page = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<XpShow id="s1" arm="on">\s*<EbaySoldLink/);
  assert.match(page, /<XpSeen id="s1" \/>/);
});

test("q1 quiet links: a holdout first, three tagged placements, every link in the on arm only, exposure on the product page", async () => {
  const { XP_TESTS } = await import("../src/lib/xp");
  const { PLACEMENTS } = await import("../src/lib/affiliate");
  const q1 = XP_TESTS.find((t) => t.id === "q1")!;
  assert.deepEqual([...q1.arms], ["off", "on"]);
  for (const p of ["quiet-nav", "quiet-facts", "quiet-about"]) assert.ok((PLACEMENTS as readonly string[]).includes(p), p);
  const page = readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.ok(page.includes('<XpSeen id="q1" />'));
  // every quiet link sits inside an XpShow q1 "on" block
  const blocks = page.split('<XpShow id="q1" arm="on"').slice(1).map((b) => b.slice(0, b.indexOf("</XpShow>")));
  const inside = blocks.join("\n");
  for (const c of ["QuietNavChip", "QuietAbout", 'placement="quiet-facts"']) assert.ok(inside.includes(c), `${c} inside the on arm`);
  const outside = page.split('<XpShow id="q1" arm="on"').map((b, i) => (i === 0 ? b : b.slice(b.indexOf("</XpShow>")))).join("");
  assert.ok(!/<Quiet(NavChip|About|Link)\b/.test(outside), "no quiet link outside the on arm");
  const comp = readFileSync("src/components/QuietLinks.tsx", "utf8");
  assert.ok(comp.includes("REL_SPONSORED") && (comp.match(/>Ad</g) ?? []).length >= 1, "rel sponsored and an Ad mark");
});

test("a three-arm test (A/B/C) is a fair three-way draw, sticky, and draws only the visitor's arm", async () => {
  const { XP_BOOT_SCRIPT, XP_TESTS, xpCss } = await import("../src/lib/xp");
  const t = XP_TESTS.find((x) => x.arms.length === 3);
  assert.ok(t, "no three-arm test in the list");
  const inside = Date.parse(t.start) + 3600e3;
  const got: Record<string, number> = {};
  for (let i = 0; i < 3000; i++) {
    const ls = new Map<string, string>();
    const styles: string[] = [];
    const ctx = {
      Date: { now: () => inside },
      Math,
      localStorage: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) },
      document: { createElement: () => ({ setAttribute() {}, textContent: "" }), head: { appendChild: (s: { textContent: string }) => styles.push(s.textContent) } },
    };
    runInNewContext(XP_BOOT_SCRIPT, ctx);
    const arm = ls.get(`xp-${t.id}`) as string;
    assert.ok(t.arms.includes(arm));
    got[arm] = (got[arm] ?? 0) + 1;
    const css = styles.join("");
    for (const a of t.arms) assert.ok(css.includes(`[data-xps="${t.id}-${a}"]{display:${a === arm ? "contents" : "none"}!important}`));
    runInNewContext(XP_BOOT_SCRIPT, ctx);
    assert.equal(ls.get(`xp-${t.id}`), arm);
  }
  for (const a of t.arms) assert.ok(got[a] > 880 && got[a] < 1120, `split ${a} ${got[a]}/3000`);
  assert.ok(xpCss({ [t.id]: t.arms[2] }).includes(`[data-xps="${t.id}-${t.arms[2]}"]{display:contents!important}`));
});
