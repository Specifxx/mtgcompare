import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { XP_TESTS } from "../src/lib/xp";
import { targetUnder, suggestTarget } from "../src/components/PriceAlertForm";

// The a1 label test (2026-12-07, cleared by Product & UX): one alert control, two wordings, no new prompt.
test("a1 ran 8-11 Dec (ended early, too few sign-ups to read) with today's words as the control", () => {
  const t = XP_TESTS.find((x) => x.id === "a1");
  assert.ok(t);
  assert.deepEqual(t!.arms, ["a", "b"]);
  assert.equal(t!.start, "2026-12-08T00:00:00Z");
  assert.equal(t!.end, "2026-12-11T05:00:00Z");
});

test("arm b starts 5% under today's price, rounded down to a whole unit", () => {
  assert.equal(targetUnder(14999, 5), 14200);
  assert.equal(targetUnder(10000, 5), 9500);
  assert.equal(targetUnder(150, 5), 100);
  assert.equal(suggestTarget(10000), 9000);
});

test("the product page keeps ONE alert control carrying a1, and arm b names its price", () => {
  const page = readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.equal((page.match(/<PriceAlert\b/g) ?? []).length, 1);
  assert.match(page, /<PriceAlert[^>]*?\ba1\b/s);
  assert.match(page, /<XpSeen id="a1" \/>/);
  assert.doesNotMatch(page, /AfterBuyAlert/);
  const alert = readFileSync("src/components/premium/PriceAlert.tsx", "utf8");
  assert.match(alert, /Email me if it drops below \$\{money\(cents, region\)\}/);
  assert.match(alert, /xpArm\("a1"\) === "b"/, "the arm is asked on a tap, never at render");
});
