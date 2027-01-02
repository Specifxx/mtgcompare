// The product page follows the quick view (owner, 2026-12-30: "I want that structure for our item pages as well ... Right now we have the best
// price on the item page. I don't like that"): the product and TCGplayer's listings on the left; eBay's listings, the price history, then the
// price rows on the right; no best-price box. DECISIONS.md, 2026-12-30.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
const left = page.slice(page.indexOf('data-item-left=""'), page.indexOf('data-item-right=""'));
const right = page.slice(page.indexOf('data-item-right=""'), page.indexOf("<InlineAds "));
const inOrder = (s: string, marks: string[]) => {
  const at = marks.map((m) => s.indexOf(m));
  assert.ok(at.every((n) => n >= 0) && at.every((n, i) => i === 0 || n > at[i - 1]), at.join());
};

test("left: the photo and the name, then TCGplayer's listings, then the price alert", () => {
  inOrder(left, ['id="product-head"', "<h1", "<QuickTcgListings", "<PriceAlert"]);
});

test("right: eBay's live listings, the price history, then the price rows", () => {
  inOrder(right, ["<MiniSealedAds", "<PriceHistoryTwoLine", '<Section id="prices"', "<OfferTable"]);
  assert.match(right, /most=\{8\}/);
});

test("a phone keeps that order in one column", () => {
  const order = (mark: string) => Number([...page.slice(0, page.indexOf(mark)).matchAll(/order-(\d) min-w-0/g)].pop()?.[1]);
  assert.equal(order("<h1"), 1);
  assert.match(right, /<MiniSealedAds[\s\S]*?order-3/);
  assert.match(left, /<QuickTcgListings[^>]*order-2/);
  assert.equal(order("<PriceHistoryTwoLine"), 4);
  assert.equal(order("<PriceAlert\n"), 5);
  assert.equal(order('<Section id="prices"'), 6);
});

test("no best-price box: the first lines and the table say the price", () => {
  assert.doesNotMatch(page, /<BestPriceCard|best-phone|id="best"/);
  assert.match(left, /data-answer=""/);
  assert.match(left, /href="#prices"/);
});
