// lib/compare-magic-sealed-page.ts: the by-set section lists only sets the market carries, most in stock first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareSets } from "../src/lib/compare-magic-sealed-page";
import { SETS } from "../src/lib/sets";

test("compareSets: sets with products only, most in stock first, at most 12", () => {
  const first = SETS[0];
  const second = SETS[1];
  const counts = new Map([
    [first.code, { products: 5, inStock: 2 }],
    [second.code, { products: 9, inStock: 7 }],
    ["no-such-set", { products: 3, inStock: 3 }],
  ]);
  const out = compareSets(counts);
  assert.deepEqual(
    out.map((s) => s.set.code),
    [second.code, first.code],
  );
  assert.equal(out[0].products, 9);
  assert.equal(out[0].inStock, 7);
  // A set with no products is left out, and an unknown code never invents one.
  assert.ok(out.every((s) => s.products > 0));
  assert.ok(out.length <= 12);
  assert.deepEqual(compareSets(new Map()), []);
});
