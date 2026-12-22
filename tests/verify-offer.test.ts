// The pre-quote check (lib/verify-offer.ts, scripts/verify-cheapest.ts): Reddit feedback, 2026-12-21.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { judgeLive, quotable, shopifyJsUrl, variantIdOf, verdictText } from "../src/lib/verify-offer";

const offer = { priceCents: 9400, url: "https://shop.example/products/star-trek-play-booster-box?variant=42" };

test("the product JSON address and the stored variant are read from the link", () => {
  assert.equal(shopifyJsUrl(offer.url), "https://shop.example/products/star-trek-play-booster-box.js");
  assert.equal(shopifyJsUrl("https://shop.example/collections/mtg/products/box"), "https://shop.example/collections/mtg/products/box.js");
  assert.equal(shopifyJsUrl("https://shop.example/product/box/"), null, "a WooCommerce link is not checked this way");
  assert.equal(variantIdOf(offer.url), 42);
  assert.equal(variantIdOf("https://shop.example/products/x"), null);
});

test("a $94 offer that the store now sells at $108, or has sold out, is not quotable", () => {
  const same = judgeLive(offer, { variants: [{ id: 42, price: 9400, available: true }] });
  assert.deepEqual(same, { state: "match", liveCents: 9400 });
  assert.ok(quotable(same));
  const up = judgeLive(offer, { variants: [{ id: 42, price: 10800, available: true }] });
  assert.deepEqual(up, { state: "price-changed", liveCents: 10800 });
  assert.equal(verdictText(up, (c) => `$${(c / 100).toFixed(2)}`), "store now asks $108.00");
  assert.ok(!quotable(up));
  const sold = judgeLive(offer, { variants: [{ id: 42, price: 9400, available: false }, { id: 43, price: 30000, available: true }] });
  assert.equal(sold.state, "sold-out", "the stored variant decides, not another option of the product");
  assert.ok(!quotable(sold));
  assert.equal(judgeLive(offer, null).state, "gone");
});

test("without a stored variant, the cheapest available one is compared; a string price is read in dollars", () => {
  const noVariant = { priceCents: 10495, url: "https://shop.example/products/box" };
  assert.equal(judgeLive(noVariant, { variants: [{ id: 1, price: 9000, available: false }, { id: 2, price: 10495, available: true }] }).state, "match");
  assert.equal(judgeLive(noVariant, { variants: [{ id: 1, price: "104.95", available: true }] }).state, "match");
  assert.equal(judgeLive(noVariant, { available: false, variants: [{ id: 1, price: 10495 }] }).state, "sold-out");
  assert.equal(judgeLive(noVariant, { variants: [] }).state, "unchecked");
});

test("the check only reads: its workflow is manual, never commits and never carries a deploy marker", () => {
  const wf = readFileSync(new URL("../.github/workflows/verify-cheapest.yml", import.meta.url), "utf8");
  assert.match(wf, /workflow_dispatch/);
  assert.doesNotMatch(wf, /schedule:|git push|git commit|\[deploy\]/i);
  assert.match(wf, /contents: read/);
});
