import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PriceHistory, Point } from "../src/lib/price-history";
import { NOT_A_STORE, storeRows } from "../src/lib/store-history";
import { backtest, beatsBaseline, expand, med7, recordCalls, scoreCalls, signalsAt, wilson, CALLS_PER_KIND } from "../src/lib/insights";
import { findBannedCopy } from "../src/lib/copy-rules";

const src = (p: string) => fs.readFileSync(path.join(__dirname, "..", "src", p), "utf8");

// A history of `days` days for one market, built from per-day cents/stores arrays (change points as updatePriceHistory writes them).
function hist(days: number, series: Record<string, { c: (number | null)[]; s: number[] }>): PriceHistory {
  const since = 20000;
  const out: Record<string, Point[]> = {};
  for (const [slug, { c, s }] of Object.entries(series)) {
    const pts: Point[] = [];
    for (let i = 0; i < days; i++) {
      const last = pts[pts.length - 1];
      if (!last || last[1] !== c[i] || last[2] !== s[i]) pts.push([since + i, c[i], s[i]]);
    }
    out[slug] = pts;
  }
  return { v: 1, since, through: since + days - 1, series: { US: out } };
}
const flat = (n: number, v: number) => new Array(n).fill(v);

test("store-only rows never count a marketplace, out-of-stock or unpriced offer", () => {
  for (const s of ["tcgplayer", "ebay", "amazon", "cardmarket", "fetchtcg", "tcgplayer_au"]) assert.ok(NOT_A_STORE.test(s), s);
  for (const s of ["cardfathertcg", "tcgandgames", "universetcg"]) assert.equal(NOT_A_STORE.test(s), false, s);
  const rows = storeRows([{ id: "p1", slug: "box" }], [
    { productId: "p1", store: "tcgplayer", market: "US", priceCents: 100, inStock: true },
    { productId: "p1", store: "a", market: "US", priceCents: 5000, inStock: true },
    { productId: "p1", store: "b", market: "US", priceCents: 4000, inStock: true },
    { productId: "p1", store: "c", market: "US", priceCents: 1000, inStock: false },
    { productId: "p1", store: "d", market: "US", priceCents: null, inStock: true },
  ]);
  assert.deepEqual(rows, [{ market: "US", slug: "box", cents: 4000, stores: 2 }]);
});

test("expand and the 7-day median follow the change points and need 4 known days", () => {
  const { cents, stores } = expand([[20000, 100, 1], [20003, null, 0], [20005, 200, 2]], 20000, 20006);
  assert.deepEqual(cents, [100, 100, 100, null, null, 200, 200]);
  assert.deepEqual(stores, [1, 1, 1, 0, 0, 2, 2]);
  assert.equal(med7(cents, 6), 100);
  assert.equal(med7([null, null, null, 5, 6, 7], 5), null);
});

test("signals: a dip, thinning stock and a run-up are read from the store history only", () => {
  const n = 40;
  const h = hist(n, {
    dip: { c: [...flat(25, 10000), ...flat(15, 8000)], s: flat(n, 4) },
    thin: { c: flat(n, 5000), s: [...flat(30, 8), ...flat(10, 4)] },
    spike: { c: [...flat(25, 5000), ...flat(15, 6500)], s: flat(n, 3) },
    calm: { c: flat(n, 5000), s: flat(n, 3) },
    cheap: { c: [...flat(25, 900), ...flat(15, 500)], s: flat(n, 3) },
    glitch: { c: [...flat(25, 30000), ...flat(15, 3000)], s: flat(n, 3) },
  });
  const sigs = signalsAt(h, "US");
  const kinds = sigs.map((s) => `${s.slug}:${s.kind}`).sort();
  assert.deepEqual(kinds, ["dip:dip", "spike:spike", "thin:thin"]);
  const dip = sigs.find((s) => s.kind === "dip")!;
  assert.equal(dip.pct, -20);
  assert.equal(dip.before, 10000);
});

test("the back-test replays the rules on past days only and counts the baseline on the same days", () => {
  const n = 70;
  // Every product dips then recovers: the dip call rises, the calm ones do not.
  const series: Record<string, { c: (number | null)[]; s: number[] }> = {};
  for (let i = 0; i < 30; i++) series[`calm${i}`] = { c: flat(n, 5000), s: flat(n, 3) };
  series.bounce = { c: [...flat(30, 10000), ...flat(19, 8000), ...flat(21, 10000)], s: flat(n, 3) };
  const b = backtest(hist(n, series), "US", 7);
  assert.ok(b.periods >= 2);
  assert.ok(b.by.dip.n >= 1);
  assert.equal(b.all.n, b.periods * 31, "every priced product is in the baseline on every origin day");
  assert.ok(b.by.dip.rose >= 1 && b.all.rose === b.by.dip.rose, "only the bounce rose, and its dip call caught it");
  assert.deepEqual(wilson(0, 0), [0, 0]);
  const [lo, hi] = wilson(45, 100);
  assert.ok(lo < 45 && hi > 45);
  assert.equal(beatsBaseline({ horizon: 7, periods: 1, all: { n: 100, rose: 5, fell: 5 }, by: { dip: { n: 50, rose: 40, fell: 1 }, thin: { n: 0, rose: 0, fell: 0 }, spike: { n: 0, rose: 0, fell: 0 } } }, "dip"), false, "one period is never proof");
  assert.equal(beatsBaseline({ horizon: 7, periods: 3, all: { n: 100, rose: 5, fell: 5 }, by: { dip: { n: 50, rose: 10, fell: 1 }, thin: { n: 0, rose: 0, fell: 0 }, spike: { n: 30, rose: 1, fell: 9 } } }, "dip"), true);
  assert.equal(beatsBaseline({ horizon: 7, periods: 3, all: { n: 100, rose: 5, fell: 5 }, by: { dip: { n: 50, rose: 10, fell: 1 }, thin: { n: 0, rose: 0, fell: 0 }, spike: { n: 30, rose: 1, fell: 9 } } }, "spike"), true);
});

test("the call log is written once a day, capped, never re-calls within 14 days, and is scored only after the horizon", () => {
  const n = 40;
  const series: Record<string, { c: (number | null)[]; s: number[] }> = {};
  for (let i = 0; i < 40; i++) series[`d${i}`] = { c: [...flat(25, 10000), ...flat(15, 8000)], s: flat(n, 3) };
  const h = hist(n, series);
  const a = recordCalls(null, h, ["US"]);
  assert.equal(a.calls.filter((c) => c.k === "dip").length, CALLS_PER_KIND);
  const again = recordCalls(a, h, ["US"]);
  assert.equal(again.calls.length, a.calls.length, "a re-run the same day replaces, never doubles");
  const next = recordCalls(a, { ...h, through: h.through + 1 }, ["US"]);
  assert.ok(next.calls.filter((c) => c.d === h.through + 1).every((c) => !a.calls.some((p) => p.s === c.s && p.k === c.k)), "no re-call within 14 days");
  const sc = scoreCalls(a, h, "US");
  assert.equal(sc.by.dip.n, 0);
  assert.equal(sc.open, a.calls.length);
});

test("a call made on a price the history no longer holds is not scored: a correction is not a rise", () => {
  const cents = [...flat(40, 10000), ...flat(20, 12000)];
  const h = hist(60, { box: { c: cents, s: flat(60, 4) } });
  const at = (c: number) => scoreCalls({ v: 1, calls: [{ d: h.since + 39, m: "US", s: "box", k: "dip", c }] }, h, "US").by.dip;
  assert.deepEqual(at(10000), { n: 1, rose: 1, fell: 0 }, "the price the call was made on is still there: scored");
  assert.deepEqual(at(8000), { n: 0, rose: 0, fell: 0 }, "the $80 came from a shop taken out since: left out");
});

test("Market Insights reads only the store-only history and keeps its promises", () => {
  const code = (src("lib/insights.ts") + src("lib/insights-data.ts")).replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /readPriceHistory|tcg-market|ebay|amazon/i);
  assert.match(src("lib/insights-data.ts"), /readStoreHistory\(\)/);
  const page = src("app/[region]/insights/page.tsx");
  assert.match(page, /Not financial advice/);
  assert.match(page, /noindex: true/);
  assert.match(page, /export const dynamic = "force-dynamic"/);
  assert.equal(findBannedCopy(page.replace(/\/\/.*$/gm, "")), null);
});
