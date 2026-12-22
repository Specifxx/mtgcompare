import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isCheckoutLink, listingKeyUrl, shopifyCartUrl, withShopifyVariant } from "../src/lib/checkout-link";
import { offerLink, TCGPLAYER_KEY } from "../src/lib/affiliate";
import { offerRef, priceOf } from "../src/lib/importer";
import type { OptionProduct } from "../src/lib/listing-options";

// Straight to checkout RETIRED 2026-12-02 (mobile test report, BUG-01; DECISIONS.md): offerLink returns the store's product page
// now. shopifyCartUrl stays, for the cart drawer only. (It was as RiftCompare (#340) and OP Compare (#99), DECISIONS.md 2026-11-06.)
const PRODUCT = "https://www.cherrycollectables.com.au/products/foundations-play-booster-box";
const ID = 44123456789012;

test("the import's variant pick is still the product page, and only for a real variant id", () => {
  assert.equal(withShopifyVariant(PRODUCT, ID), `${PRODUCT}?variant=${ID}`);
  assert.equal(withShopifyVariant(PRODUCT, undefined), PRODUCT);
  assert.equal(withShopifyVariant(PRODUCT, 12), PRODUCT);
  assert.equal(listingKeyUrl(`${PRODUCT}?variant=${ID}`), PRODUCT);
  assert.equal(offerRef("cherry", `${PRODUCT}?variant=${ID}`), offerRef("cherry", PRODUCT), "the variant is not a listing's identity");
});

test("the cart permalink (cart drawer only), and the offer link that no longer uses it", () => {
  assert.equal(shopifyCartUrl(`${PRODUCT}?variant=${ID}`), `https://www.cherrycollectables.com.au/cart/${ID}:1`);
  // Straight to checkout retired 2026-12-02 (mobile test report, BUG-01): the buy link is the product page, variant kept.
  const link = offerLink("cherry", `${PRODUCT}?variant=${ID}`, "au", "product-best");
  assert.equal(link.href, `${PRODUCT}?variant=${ID}`);
  assert.ok(!isCheckoutLink(link.href));
  assert.equal(offerLink("cherry", PRODUCT, "au", "product-best").href, PRODUCT, "no variant → product page, untouched");
  assert.ok(!isCheckoutLink(offerLink(TCGPLAYER_KEY, "https://www.tcgplayer.com/product/1", "us", "product-best").href));
});

test("Awin still wins over the plain product link", () => {
  const src = readFileSync(new URL("../src/lib/affiliate.ts", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export function offerLink("));
  assert.ok(body.indexOf("if (awin) return") > 0 && !body.includes("shopifyCartUrl("), "Awin first, and no checkout rewrite in offerLink any more");
});

test("priceOf names the in-stock variant it priced", () => {
  const p = { id: "x", title: "x", url: PRODUCT, imageUrl: null, currency: null, variants: [
    { id: 1000001, priceCents: 30000, available: true },
    { id: 1000002, priceCents: 25000, available: true },
    { id: 1000003, priceCents: 20000, available: false },
  ] };
  const box: OptionProduct = { type: "play-booster-box", groupKey: "blb|play-booster-box", set: null };
  assert.equal(priceOf(p, 0, box)?.variantId, 1000002);
  assert.equal(priceOf({ ...p, variants: [{ id: 1000003, priceCents: 20000, available: false }] }, 0, box)?.variantId, undefined, "sold out → no cart");
});
