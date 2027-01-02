// Cases first (owner, 2026-12-31: "More booster boxes and cases need buy click links pls … Cases first as well. Big ticket items").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isCaseName } from "../src/lib/case-first";
import { caseRowsFromFiles, CASE_ROWS, withCases } from "../src/lib/ebay-cases";
import type { ListingRow } from "../src/lib/ebay-read";
import { XP_TESTS } from "../src/lib/xp";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("a box's page and quick view carry the set's sealed case above the price rows, for everyone", () => {
  assert.ok(!XP_TESTS.some((t) => t.id === "cm1"), "the half-of-visitors test is closed");
  const page = read("src/app/[region]/p/[slug]/page.tsx");
  assert.ok(page.indexOf('<CaseBuy data={kase}') > page.indexOf('id="history"') && page.indexOf('<CaseBuy data={kase}') < page.indexOf('<Section id="prices"'));
  const quick = read("src/components/QuickView.tsx");
  assert.ok(quick.indexOf("<CaseBuy ") > 0 && quick.indexOf("<CaseBuy ") < quick.indexOf("<OfferRowsWithEbay "));
  const block = read("src/components/CaseBuy.tsx");
  assert.match(block, /rel=\{REL_SPONSORED\}/);
  assert.match(block, /Ad · Buying several\?/);
  assert.ok(block.indexOf("<span>TCGplayer</span>") < block.indexOf('"eBay" : "Check on eBay"'));
  assert.doesNotMatch(block.replace(/\/\/.*$/gm, ""), /cheapest|best price|amazon/i);
  assert.match(read("src/lib/case-buy.ts"), /perBox: maths\?\.count && maths\.perBoxCents/);
});

const row = (itemId: string, title: string): ListingRow => ({ feed: "EBAY_US|sealed", rank: 0, itemId, title, imageUrl: "", priceValue: "1", currency: "USD", shipValue: null, shipFree: true, condition: "New", url: "", fetchedAt: new Date(0) });

test("the site's eBay listings open with a case, then a box, and no listing shows twice", () => {
  const out = withCases([row("b1", "X Booster Box"), row("c1", "X Booster Box Case"), row("b2", "Y Booster Box")], [row("c1", "X Booster Box Case"), row("c2", "Z Booster Box Case")]);
  assert.deepEqual(out.map((r) => r.itemId), ["c1", "b1", "c2", "b2"]);
});

test("the cases come from their own stored feeds: one listing each, sealed cases only", () => {
  const rows = caseRowsFromFiles("EBAY_US", new Date(0), () => true);
  assert.ok(rows.length > 0 && rows.length <= CASE_ROWS);
  assert.equal(new Set(rows.map((r) => r.feed)).size, rows.length);
  for (const r of rows) {
    assert.ok(isCaseName(r.title), r.title);
    assert.match(r.feed, /^EBAY_US\|item:/);
    assert.ok(Number(r.priceValue) <= 4000, r.priceValue);
  }
});
