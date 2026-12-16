// "Split this box with friends" (lib/box-split.ts, the test kit's x1): real numbers only, the shares cover the price, nothing stored
// (the group size rides in the #hash), and the card sits under the price table only where the pack count is fixed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clampPeople, evenSizes, splitFromHash, splitPlan, splitText, splitUrl } from "../src/lib/box-split";
import { XP_TESTS } from "../src/lib/xp";

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("a 36-pack box at $144.00 for 4 people is $36.00 and 9 packs each, none left", () => {
  assert.deepEqual(splitPlan(14400, 36, 4), { people: 4, eachCents: 3600, packsEach: 9, leftover: 0 });
});

test("shares round UP so they always cover the price, and leftover packs are counted", () => {
  const p = splitPlan(10000, 36, 7)!;
  assert.equal(p.eachCents, 1429);
  assert.ok(p.eachCents * p.people >= 10000);
  assert.equal(p.packsEach, 5);
  assert.equal(p.leftover, 1);
});

test("no plan without a price, a pack count, or more people than packs", () => {
  assert.equal(splitPlan(null, 36, 3), null);
  assert.equal(splitPlan(0, 36, 3), null);
  assert.equal(splitPlan(5000, null, 3), null);
  assert.equal(splitPlan(5000, 1, 2), null);
  assert.equal(splitPlan(5000, 6, 8), null);
});

test("group sizes are clamped to 2-8", () => {
  assert.equal(clampPeople(1), 2);
  assert.equal(clampPeople(99), 8);
  assert.equal(clampPeople(Number.NaN), 3);
});

test("even sizes of a 36-pack box", () => {
  assert.deepEqual(evenSizes(36), [2, 3, 4, 6]);
});

test("the hash carries the group size and nothing else is read", () => {
  assert.equal(splitFromHash("#split=4"), 4);
  assert.equal(splitFromHash("#x=1&split=6"), 6);
  assert.equal(splitFromHash("#split=1"), null);
  assert.equal(splitFromHash("#split=12"), null);
  assert.equal(splitFromHash("#splitter=4"), null);
  assert.equal(splitFromHash(""), null);
});

test("the shared link is the product page with share tags and the size in the hash", () => {
  const u = new URL(splitUrl("https://mtgcompare.app", "/us/p/some-box", 4));
  assert.equal(u.pathname, "/us/p/some-box");
  assert.equal(u.searchParams.get("utm_source"), "share");
  assert.equal(u.searchParams.get("utm_medium"), "split");
  assert.equal(u.hash, "#split=4");
});

test("the message names the real price, store and 'before postage'", () => {
  const plan = splitPlan(14400, 36, 4)!;
  const t = splitText("Foundations Play Booster Box", plan, { cents: 14400, store: "Some Store" }, (c) => `$${(c / 100).toFixed(2)}`, "MTG Compare");
  assert.match(t, /\$36\.00 each/);
  assert.match(t, /9 packs each/);
  assert.match(t, /\$144\.00 at Some Store \(before postage\)/);
});

test("x1 is a 14-day test with off as the control", () => {
  const t = XP_TESTS.find((x) => x.id === "x1")!;
  assert.deepEqual(t.arms, ["off", "on"]);
  assert.equal(Date.parse(t.end) - Date.parse(t.start), 14 * 86_400_000);
});

test("the product page shows the card only with a store price and a fixed pack count of 6 or more", () => {
  const page = src("app/[region]/p/[slug]/page.tsx");
  assert.match(page, /splitStore && packs != null && packs >= 6/);
  assert.match(page, /open\.find\(\(o\) => !o\.marketplace\)/);
  assert.match(page, /<BoxSplit arrivalOnly/);
});
