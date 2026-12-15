import test from "node:test";
import assert from "node:assert/strict";
import { comparisonOption } from "../src/lib/comparison-option";

const p = { slug: "day", name: "Day", setCode: "A", productType: "box", inStockStores: 1, marketplaceOpen: false, lowestPriceCents: 200 };
const other = { ...p, slug: "night", name: "Night" };

test("prefer matching format, then lowest open price, without changing grid order", () => {
  const rows = [{ ...other, slug: "pack", productType: "pack", lowestPriceCents: 1 }, { ...other, slug: "case", lowestPriceCents: 300 }, other];
  assert.equal(comparisonOption(p, rows, [])?.slug, "night");
  assert.equal(rows[0].slug, "pack");
});

test("ignore self, unavailable, missing and zero prices, allow marketplace fallback", () => {
  const rows = [p, { ...other, inStockStores: 0 }, { ...other, lowestPriceCents: null }, { ...other, lowestPriceCents: 0 }];
  assert.equal(comparisonOption(p, rows, []), null);
  assert.equal(comparisonOption(p, rows, [{ ...other, setCode: "B", inStockStores: 0, marketplaceOpen: true }])?.slug, "night");
});
