// What this browser opened (lib/suggest-panel.ts) orders the cheaper finds and the leaderboard test's products.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addSeen, slugsOf, suggestOrder, withoutThisPage } from "../src/lib/suggest-panel";

test("the visitor's own sets come first, the page's own product never", () => {
  const pool = ["prismatic-evolutions-elite-trainer-box", "surging-sparks-booster-box", "surging-sparks-booster-bundle", "151-booster-bundle"].map((slug) => ({ slug }));
  const seen = addSeen([], "/us/p/surging-sparks-booster-box");
  assert.deepEqual(seen, ["surging-sparks-booster-box"]);
  const got = suggestOrder(withoutThisPage(pool, "/us/p/surging-sparks-booster-box"), seen);
  assert.deepEqual(got.items.map((t) => t.slug), ["surging-sparks-booster-bundle", "prismatic-evolutions-elite-trainer-box", "151-booster-bundle"]);
  assert.equal(got.personal, true);
  assert.equal(suggestOrder(pool, ["journey-together"]).personal, false, "never claims a reason it does not have");
  assert.equal(suggestOrder(pool, []).personal, false);
  assert.equal(suggestOrder([{ slug: "ogn-booster-box", set: "ogn" }], ["jinx-ogn-251s-298"]).personal, true, "a card's address names its set");
});

test("slugs are read from product, card and set pages only", () => {
  assert.deepEqual(slugsOf("/us/p/x-box"), ["x-box"]);
  assert.deepEqual(slugsOf("/card-prices/bloomburrow/ral"), ["ral", "bloomburrow"]);
  assert.deepEqual(slugsOf("/blog/x-box"), []);
  assert.deepEqual(slugsOf("/"), []);
  assert.equal(addSeen(Array.from({ length: 12 }, (_, i) => `s${i}`), "/sets/new-set").length, 12);
});
