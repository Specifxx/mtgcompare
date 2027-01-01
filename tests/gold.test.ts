// Bronze, Silver, Gold, Diamond (owner, 2026-12-25; DECISIONS.md): what the plan page says and what the tools are built on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DIAMOND_PRICE, GOLD_PRICE, GOLD_TOOLS, SILVER_NEXT, SILVER_NOW, has, perMonth, savingPct, usd, yearSaving, RISE_AT, RISE_DAY, RISE_HEADLINE, RISE_LINE, RISE_NOTE_FROM, passLine, riseNoteOn, silverPrice } from "../src/lib/plans";
import { PREVIEW_ROWS, previewOf, viewOf, type GoldFile, type GoldRow } from "../src/lib/gold-tools";
import { buildGold, readGold } from "../src/lib/gold-file";
import { NOT_A_STORE, storeRows } from "../src/lib/store-history";
import { PLAN_SITE } from "../src/lib/plan-config";
import { STORES } from "../src/lib/stores";

const read = (p: string) => readFileSync(p, "utf8");

test("the page shows what the shared service bills", () => {
  assert.deepEqual([SILVER_NOW, SILVER_NEXT, GOLD_PRICE, DIAMOND_PRICE].map((p) => [usd(p.month), usd(p.year)]), [["$5.99", "$49.99"], ["$7.79", "$64.99"], ["$9.99", "$79.99"], ["$79.99", "$799.99"]]);
  for (const p of [SILVER_NOW, SILVER_NEXT, GOLD_PRICE, DIAMOND_PRICE]) {
    assert.ok(Math.abs(perMonth(p) * 12 - p.year) < 0.13, "a yearly price never reads cheaper than it is");
    assert.ok(yearSaving(p) > 0 && savingPct(p) < 40);
  }
  assert.ok(has("diamond", "gold") && !has("silver", "gold") && !has(null, "silver"));
});

test("Silver's next rise (owner, 2027-01-01): 30% to $7.79 and $64.99 from 1 March 2027 in Sydney, said on the page until then", () => {
  assert.equal(RISE_AT, Date.parse("2027-03-01T00:00:00+11:00"));
  assert.equal(RISE_DAY, "1 March 2027");
  assert.deepEqual([silverPrice(RISE_AT - 1), silverPrice(RISE_AT)], [SILVER_NOW, SILVER_NEXT]);
  assert.deepEqual([RISE_NOTE_FROM - 1, RISE_NOTE_FROM, RISE_AT - 1, RISE_AT].map(riseNoteOn), [false, true, true, false]);
  assert.deepEqual([RISE_AT - 1, RISE_AT].map((t) => passLine(t).find((p) => p.id === "month")?.price), [6.99, 8.99], "a month's pass always costs more than a month of the plan");
  // What waiting costs, in figures that add up, and the promise to members (owner: "a cost for the delay", "every 3 months").
  assert.equal(RISE_HEADLINE, "Silver goes up 30% on 1 March 2027.");
  for (const w of ["US$5.99 to US$7.79 a month", "US$49.99 to US$64.99 a year", "waiting costs you US$21.60 more a year", "every three months, but never for members who stay"]) assert.ok(RISE_LINE.includes(w), w);
});

const row = (i: number, o: Partial<GoldRow> = {}): GoldRow => ({
  id: String(i), name: `Box ${i}`, href: `/:r/p/${i}`, img: null, set: "Set", kind: "sealed", now: 3000, p1: 2, p7: 5 + i, p30: 9, stores: 4, s14: 8, lo: 2950, hi: 6000, up: 4, score: 80, med: 3900, spark: [1, 2, 3], ...o,
});
const file: GoldFile = {
  v: 1, market: "US", currency: "USD", through: "2026-12-25", days: 60, rows: Array.from({ length: 12 }, (_, i) => row(i)),
  stores: ["A", "B", "C", "D"].map((name, k) => ({ name, p: Object.fromEntries(Array.from({ length: k ? 12 : 10 }, (_, i) => [i, 3000 + k * 50])) })),
};

test("every tool draws rows, and the free page never carries more than the first few", () => {
  for (const t of GOLD_TOOLS) {
    const all = viewOf(t.id, file);
    assert.ok(all.rows.length > 0, t.id);
    assert.ok(previewOf(t.id, file).rows.length <= PREVIEW_ROWS, t.id);
    for (const r of all.rows) assert.equal(r.cells.length, all.cols.length, t.id);
  }
});

test("the tools are built on stores' own prices only: no TCGplayer, eBay, Amazon or Cardmarket row gets in", () => {
  for (const k of ["tcgplayer", "ebay", "ebay_us", "amazon", "cardmarket"]) assert.match(k, NOT_A_STORE);
  const s = STORES.find((x) => !NOT_A_STORE.test(x.key))!.key;
  const p = [{ id: "1", slug: "box", name: "Box", setCode: null, imageUrl: null }];
  const offers = [{ productId: "1", store: "tcgplayer", market: "US", priceCents: 100, inStock: true }, { productId: "1", store: s, market: "US", priceCents: 900, inStock: true }];
  assert.deepEqual(storeRows(p, offers), [{ market: "US", slug: "box", cents: 900, stores: 1 }]);
  const h = { v: 1, since: 1, through: 30, series: { US: { box: [[1, 900, 3]] } } } as unknown as Parameters<typeof buildGold>[0];
  assert.deepEqual(buildGold(h, p, offers), [], "a market with almost nothing gets no file");
  assert.match(read("scripts/export-public-data.ts"), /writeGold\(buildGold\(storeHistory/, "every import writes the files again");
});

test("the prepared files read back, every product link has a region slot, and every link the plans list is a page", () => {
  const us = readGold("US");
  assert.ok(us && us.rows.length > 50);
  for (const r of us.rows) assert.match(r.href, /^\/:r\/p\/[a-z0-9-]+$/);
  assert.equal(readGold("../x"), null);
  assert.equal(PLAN_SITE.itemHref("/:r/deals", "au"), "/au/deals");
  assert.equal(PLAN_SITE.toolHref("movers", undefined), "/us/premium/movers");
  for (const f of PLAN_SITE.silver) {
    const at = f.href.startsWith("/:r/") ? `src/app/[region]${f.href.slice(3)}` : `src/app/(site)${f.href}`;
    assert.ok(existsSync(`${at}/page.tsx`), f.href);
  }
});

test("the Premium drop-down is in the header and in the phone menu, with every tool", () => {
  assert.match(read("src/components/Header.tsx"), /<HeaderPremium region=\{region\}/);
  assert.match(read("src/components/MobileMenu.tsx"), /<PremiumMenuList /);
  assert.match(read("src/components/plans/PremiumMenu.tsx"), /GOLD_TOOLS\.filter/);
  assert.match(read("src/app/[region]/premium/[tool]/page.tsx"), /robots: \{ index: false/);
  assert.doesNotMatch(read("src/lib/plans.ts") + read("src/components/plans/PlanPage.tsx"), /most popular|testimonial"/i, "no claim we cannot show");
});
