import assert from "node:assert/strict";
import { test } from "node:test";
import type { BasketPlan } from "../src/lib/basket-optimize";
import { listHash, parseHash, optionsFor, validList } from "../src/lib/basket-options";

test("basket links carry only slugs and quantities and reject malformed or oversize input", () => {
  const items = [{ slug: "one-box", qty: 20 }, { slug: "another", qty: 1 }];
  assert.deepEqual(parseHash(listHash(items), 30), items);
  assert.equal(parseHash(listHash(items), 1), null);
  for (const hash of ["#list=x:0", "#list=x:21", "#list=x:1,x:2", "#list=x:2:3", "#list=../x:1", "#list=x:1.5", "#list=x:1e1", "#list="]) {
    assert.equal(parseHash(hash, 30), null);
  }
  assert.equal(validList([null], 30), false);
});

test("only comparable totals appear publicly, with no checkout details or duplicate store counts", () => {
  const plan = (storeCount: number, totalCents: number) => ({
    storeCount, totalCents, coveredCopies: 4, matchedCards: 3, itemsCents: 900, shippingCents: totalCents - 900, topUpCents: 0,
    stores: [{ name: "secret", lines: [{ url: "private" }], postage: { basis: "estimate" } }],
  } as unknown as BasketPlan);
  const result = { plan: plan(3, 1100), alternatives: { singleStore: plan(1, 1300), twoStores: plan(2, 1200), twoStoresNone: null } };
  const rows = optionsFor(result);
  assert.deepEqual(rows.map(x => x.totalCents), [1100,1300,1200]);
  assert.ok(rows.every(x => x.estimated));
  assert.doesNotMatch(JSON.stringify(rows), /secret|private|stores"|lines"/);
  result.plan = plan(2, 1200);
  result.alternatives.singleStore.coveredCopies = 2;
  assert.equal(optionsFor(result).length, 1);
});
