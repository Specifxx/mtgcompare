// Who sees how much price history (owner, 2026-12-30): 1 day and 7 days for everyone, 7 days first; 30 days, 3 months and All are
// Premium's, shown with a padlock, and never sent to a visitor's page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_RANGE, FREE_HISTORY_DAYS, HISTORY_RANGES, isFreeRange, rangesFor, recordedDays, windowDated, windowPoints } from "../src/lib/history-access";
import { LOCKED_FEATURES } from "../src/lib/feature-lock";

const read = (p: string) => readFileSync(p, "utf8");

test("1D and 7D are free, 7D is the default, the rest is Premium's", () => {
  assert.equal(FREE_HISTORY_DAYS, 7);
  assert.equal(DEFAULT_RANGE, "7D");
  assert.deepEqual(HISTORY_RANGES.filter((r) => isFreeRange(r.key)).map((r) => r.key), ["1D", "7D"]);
  assert.deepEqual(HISTORY_RANGES.filter((r) => !isFreeRange(r.key)).map((r) => r.key), ["30D", "3M", "All"]);
});

test("a longer range is offered only where that many days were recorded", () => {
  const keys = (n: number) => rangesFor(n).map((r) => r.key);
  assert.deepEqual(keys(0), ["1D", "7D"]);
  assert.deepEqual(keys(8), ["1D", "7D"]);
  assert.deepEqual(keys(20), ["1D", "7D", "All"]);
  assert.deepEqual(keys(76), ["1D", "7D", "30D", "All"]);
  assert.deepEqual(keys(200), ["1D", "7D", "30D", "3M", "All"]);
});

test("the free window is the day 7 days ago up to today, opened by the value that held then", () => {
  assert.deepEqual(windowPoints([[10, 500], [90, 400], [98, 300]], 100), [[93, 400], [98, 300]]);
  assert.deepEqual(windowPoints([[97, 500]], 100), [[97, 500]], "a new series starts where it starts");
  assert.deepEqual(windowPoints([], 100), []);
  assert.equal(recordedDays([[25, 1]], 100), 76);
  const days = Array.from({ length: 30 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, "0")}`, i] as const);
  assert.equal(windowDated(days).length, 8);
  assert.equal(windowDated(days)[0][0], "2026-12-23");
});

test("a padlock opens the offer in place, counts the press and links straight to /premium", () => {
  assert.ok("price_history" in LOCKED_FEATURES);
  const gate = read("src/components/premium/HistoryGate.tsx");
  assert.match(gate, /pressLocked\("price_history"/);
  assert.match(gate, /href="\/premium\?from=price_history"/);
  assert.match(gate, /PREMIUM_PRICE_LINE/, "the price is the site's one price line, never typed here");
});
