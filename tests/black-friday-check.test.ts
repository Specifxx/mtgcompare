import { test } from "node:test";
import assert from "node:assert/strict";
import { blackFridayCheck } from "../src/lib/black-friday-check";
import { dayOf, type PriceHistory } from "../src/lib/price-history";

const d = (iso: string) => dayOf(iso);
const h = (series: PriceHistory["series"][string], through = "2026-12-25"): PriceHistory => ({ v: 1, since: d("2026-10-15"), through: d(through), series: { AU: series } }) as PriceHistory;

test("the weekend's cheapest price, against the last one recorded", () => {
  const c = blackFridayCheck(
    h({
      cheaper: [[d("2026-11-01"), 22000, 9], [d("2026-12-10"), 19800, 40]],
      dearer: [[d("2026-11-01"), 11000, 9], [d("2026-11-28"), 9000, 9], [d("2026-12-01"), 10500, 12]],
      same: [[d("2026-11-01"), 5000, 5]],
      oneShop: [[d("2026-11-01"), 5000, 1]],
      soldOut: [[d("2026-11-01"), 5000, 5], [d("2026-12-02"), null, 0]],
      changedListing: [[d("2026-11-01"), 10000, 5], [d("2026-12-02"), 3000, 5]],
      newSince: [[d("2026-12-02"), 3000, 5]],
    }),
    "AU",
  )!;
  assert.deepEqual(c.rows.map((x) => [x.slug, x.then, x.now]), [["cheaper", 22000, 19800], ["dearer", 9000, 10500], ["same", 5000, 5000]]);
  assert.deepEqual([c.same, c.lower, c.higher], [2, 1, 1]);
});

test("nothing to compare: null, never a made-up figure", () => {
  assert.equal(blackFridayCheck(null, "AU"), null);
  assert.equal(blackFridayCheck(h({ x: [[d("2026-11-01"), 5000, 5]] }, "2026-11-30"), "AU"), null);
  assert.equal(blackFridayCheck(h({ x: [[d("2026-11-01"), 5000, 5]] }), "UK"), null);
});
