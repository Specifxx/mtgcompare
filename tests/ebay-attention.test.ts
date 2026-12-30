import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mixStores } from "../src/lib/suggest-panel";

// Owner, 2026-12-30: "Why are we sending triple the buy clicks to TCGPlayer than eBay can we fix that pls - get more eBay ads more attention".
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const before = (s: string, a: string, b: string) => assert.ok(s.includes(a) && s.includes(b) && s.indexOf(a) < s.indexOf(b), `${a} comes before ${b}`);

test("every eBay tile in the quick view and on the product page has a solid View on eBay button", () => {
  assert.match(read("src/components/EbayStrip.tsx"), /bg-\[#0064d2\][\s\S]*View on eBay/);
});

test("eBay comes first in the home page's ads and in Suggested for you, and the two take turns", () => {
  const home = read("src/components/HomeAdsKit.tsx");
  before(home, '["ebay", ebay]', '["tcg", tcg]');
  before(home, '<Case shop="ebay"', '<Case shop="tcg"');
  assert.deepEqual(mixStores([{ key: "t" }, { key: "t2" }], [{ key: "e" }]).map((x) => x.store), ["ebay", "tcgplayer", "tcgplayer"]);
});

test("TCGplayer's row no longer glows for half the visitors (tg1 ended)", () => {
  assert.match(read("src/lib/xp.ts"), /id: "tg1"[^\n]*end: "2026-12-30/);
});

test("side rails: eBay on the left with a solid button, TCGplayer on the right; the strip under the title takes turns, eBay first", async () => {
  const rails = read("src/components/GutterAds.tsx");
  before(rails, 'side="left" shop="ebay"', 'side="right" shop="tcg"');
  assert.match(rails, /View on eBay/);
  const strip = read("src/components/TitleAds.tsx");
  before(strip, "ebay.map(", "tcg.map(");
  assert.match(strip, /!own && live\.length >= EACH/, "a set's own page keeps to that set");
  const { casesLast, takeTurns } = await import("../src/components/ebay-tiles");
  assert.deepEqual(takeTurns(["e1", "e2"], ["t1", "t2", "t3"]), ["e1", "t1", "e2", "t2", "t3"]);
  assert.deepEqual(casesLast(["Booster Box Case", "Showcase Pack", "Box"], (x) => x), ["Showcase Pack", "Box", "Booster Box Case"]);
});
