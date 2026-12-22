import { test } from "node:test";
import assert from "node:assert/strict";
import { medianDelivered, rankRows } from "../src/lib/shipping-rank";
import { medianSaving } from "../src/lib/format";

const row = (cents: number, ship: number | null, open = true) => ({ open, cents, ship: ship == null ? null : { min: ship } });

test("$95 + $20 ranks behind $105 shipped free under Price + shipping, and ahead under Price (Reddit feedback, 2026-12-21)", () => {
  const a = row(9500, 2000);
  const b = row(10500, 0);
  assert.deepEqual(rankRows([a, b], "total"), [b, a]);
  assert.deepEqual(rankRows([a, b], "price"), [a, b]);
});

test("the delivered median counts only stores with measured shipping, on price + shipping", () => {
  const m = medianDelivered([row(10000, 500), row(9000, 2000), row(12000, 0), row(5000, null), row(1000, 0, false)]);
  assert.deepEqual(m, { cents: 11000, stores: 3 }, "105, 110 and 120: the $50 unknown and the sold-out row are left out");
  assert.equal(medianDelivered([row(10000, 500), row(9000, 2000), row(5000, null)]), null, "under 3 measured stores, none");
  assert.deepEqual(medianDelivered([row(10000, 0), row(11000, 0), row(12000, 0), row(13000, 0)]), { cents: 11500, stores: 4 });
});

test("the saving badge names its basis", () => {
  assert.equal(medianSaving(9000, 11000, 4, "delivered"), "18% below the median delivered price of 4 stores");
  assert.equal(medianSaving(9000, 11000, 4), "18% below the median of 4 stores");
  assert.equal(medianSaving(10500, 11000, 4, "delivered"), null, "under 10% below says nothing");
});
