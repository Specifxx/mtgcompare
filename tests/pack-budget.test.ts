import { test } from "node:test";
import assert from "node:assert/strict";
import { affordable, budgetCents, minimumPackCost, packSteps } from "../src/lib/pack-budget";

test("budgets preserve cents and reject ambiguous or invalid amounts", () => {
  assert.equal(budgetCents(" 25,09 "), 2509);
  assert.equal(budgetCents("25.5"), 2550);
  assert.equal(budgetCents("0"), 0);
  for (const invalid of ["", "1,000", "-1", "1e3", "$12", "1.001", "NaN"]) assert.equal(budgetCents(invalid), null);
});

test("maximise packs from one item, break ties by price, handle exact limits", () => {
  const row = (packs: number, cents: number) => ({ packs, cents, slug: String(cents), name: "Test" });
  const steps = packSteps([row(9, 5100), row(6, 4000), row(9, 5000), row(1, 399), row(3, 4000), row(12, 0), row(0, 1)]);
  assert.deepEqual(steps, [row(1, 399), row(6, 4000), row(9, 5000)]);
  assert.equal(affordable(steps, 398), undefined);
  assert.equal(affordable(steps, 4999)?.packs, 6);
  assert.equal(affordable(steps, 5000)?.cents, 5000);
  assert.equal(affordable(steps, 10000)?.cents, 5000);
  assert.equal(affordable([], 10000), undefined);
});

test("minimum pack cost agrees with a full search including ties and overshoot", () => {
  const rows = [[3, 500], [3, 300], [6, 750], [8, 750], [7, 900], [24, 2400]].map(([packs, cents], i) =>
    ({ packs, cents, name: "Item " + i, slug: "item-" + i }));
  const steps = packSteps(rows);
  for (let n = 1; n <= 25; n++) {
    const expected = rows.filter(r => r.packs >= n).sort((a,b) => a.cents - b.cents || b.packs - a.packs)[0];
    assert.deepEqual(minimumPackCost(steps, String(n)), { target: n, product: expected });
  }
  for (const bad of ["", "0", "1.5", "-2", "12x", "10000"]) assert.equal(minimumPackCost(steps, bad), null);
});
