import { test } from "node:test";
import assert from "node:assert/strict";
import { GIVEAWAY, GIVEAWAY_NEXT, closesShort, currentGiveaway, nextGiveaway, roundState, winnerTimeline } from "../src/lib/giveaway";

// Giveaway rounds (owner, 2026-12-03): the next round opens the second after this one closes, so there is never a gap.
test("rounds roll over with no gap", () => {
  assert.equal(currentGiveaway(new Date("2026-12-10T00:00:00Z")).key, GIVEAWAY.key);
  assert.equal(nextGiveaway(new Date("2026-12-10T00:00:00Z"))?.key, GIVEAWAY_NEXT.key);
  const after = new Date("2026-12-15T01:00:00Z");
  assert.equal(currentGiveaway(after).key, GIVEAWAY_NEXT.key);
  assert.equal(roundState(GIVEAWAY, after), "closed");
  assert.equal(roundState(GIVEAWAY_NEXT, after), "open");
  assert.equal(nextGiveaway(after), null);
});

test("the next round starts within a second of the close and gives real dates", () => {
  const gap = Date.parse(GIVEAWAY_NEXT.opensAt) - Date.parse(GIVEAWAY.closesAt);
  assert.ok(gap >= 0 && gap <= 2000, `gap ${gap}`);
  assert.equal(closesShort(GIVEAWAY), "14 Dec");
  const t = winnerTimeline(GIVEAWAY);
  assert.ok(t.length >= 4);
  assert.match(t[t.length - 1].what, /prize expires/);
  assert.doesNotMatch(t.map((x) => x.what).join(" "), /redraw/i);
});
