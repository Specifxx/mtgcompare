import { test } from "node:test";
import assert from "node:assert/strict";
import { BUDGET_STYLES, STYLE_MIN_STORES, dealHand, dealScore, savingPct, whyThisOne, type BudgetItem } from "../src/lib/budget";

const it = (o: Partial<BudgetItem> & { slug: string }): BudgetItem => ({ name: o.slug, type: "Booster Box", setCode: null, lowestCents: 10000, medianCents: 12000, stores: 3, ...o });

test("the score is 70 points of saving under the median plus 30 of stores in stock, and says nothing it cannot back", () => {
  assert.equal(dealScore({ lowestCents: 7000, medianCents: 10000, stores: 5 }), 100, "30% under and 5 stores: full marks");
  assert.equal(dealScore({ lowestCents: 8500, medianCents: 10000, stores: 5 }), 65, "15% under is half of 70, plus 30");
  assert.equal(dealScore({ lowestCents: 10000, medianCents: 10000, stores: 2 }), 12, "no saving: only the store points");
  assert.equal(dealScore({ lowestCents: 5000, medianCents: null, stores: 1 }), 6, "no median: no saving points, never a guess");
  assert.equal(dealScore({ lowestCents: 20000, medianCents: 10000, stores: 9 }), 30, "over the median earns none, stores cap at 5");
  assert.equal(savingPct({ lowestCents: 8200, medianCents: 10000 }), 18);
  assert.equal(savingPct({ lowestCents: 8200, medianCents: null }), 0);
});

test("the hand respects the budget, the style's store rule and the type, best score first, at most five", () => {
  const items = [
    it({ slug: "a", lowestCents: 9000, medianCents: 12000, stores: 4 }),
    it({ slug: "b", lowestCents: 9500, medianCents: 9600, stores: 1 }),
    it({ slug: "c", lowestCents: 30000, stores: 6 }),
    it({ slug: "d", lowestCents: 8000, medianCents: 12000, stores: 2, type: "Bundle" }),
    ...["e", "f", "g", "h", "i"].map((s) => it({ slug: s, lowestCents: 5000, medianCents: 5000, stores: 3 })),
  ];
  const safe = dealHand(items, 10000, "safe", null);
  assert.ok(safe.length <= 5 && safe.every((p) => p.item.stores >= 3 && p.item.lowestCents <= 10000));
  assert.equal(safe[0]!.item.slug, "a");
  assert.ok(!dealHand(items, 10000, "balanced", null).some((p) => p.item.slug === "b"), "one store is not balanced");
  assert.deepEqual(dealHand([items[1]!], 10000, "moonshot", null).map((p) => p.item.slug), ["b"], "moonshot takes one store");
  assert.deepEqual(dealHand([items[1]!], 10000, "balanced", null), []);
  assert.deepEqual(dealHand(items, 10000, "balanced", "Bundle").map((p) => p.item.slug), ["d"]);
  assert.equal(dealHand(items, 100, "moonshot", null).length, 0);
  assert.deepEqual(BUDGET_STYLES.map((s) => STYLE_MIN_STORES[s]), [3, 2, 0]);
});

test("the reason line uses only the product's own numbers", () => {
  const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;
  assert.equal(whyThisOne(it({ slug: "a", lowestCents: 9000, medianCents: 12000, stores: 4 }), 10000, fmt), "25% under the median of the stores that have it, in stock at 4 stores, $10.00 of your budget left");
  assert.match(whyThisOne(it({ slug: "n", medianCents: null, stores: 1 }), 20000, fmt), /too few stores for a median, in stock at 1 store,/);
});

test("a budget is spent, not answered with packs: cheap things show only when nothing dearer fits", () => {
  const items = [it({ slug: "pack", lowestCents: 400, medianCents: 800, stores: 9 }), it({ slug: "bundle", lowestCents: 5000, medianCents: 5000, stores: 3 })];
  assert.deepEqual(dealHand(items, 10000, "safe", null).map((p) => p.item.slug), ["bundle"]);
  assert.deepEqual(dealHand(items, 2000, "safe", null).map((p) => p.item.slug), ["pack"]);
});
