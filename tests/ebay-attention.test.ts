import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lookedLinks } from "../src/lib/last-looked";

// Owner, 2026-12-30: "Why are we sending triple the buy clicks to TCGPlayer than eBay can we fix that pls - get more eBay ads more attention".
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const before = (s: string, a: string, b: string) => assert.ok(s.includes(a) && s.includes(b) && s.indexOf(a) < s.indexOf(b), `${a} comes before ${b}`);

test("every eBay tile in the quick view and on the product page has a solid green button: View deal, or Check on eBay with no listing", () => {
  assert.match(read("src/components/EbayStrip.tsx"), /bg-\[#15803d\][\s\S]*Check on eBay[\s\S]*View deal|bg-\[#15803d\][\s\S]*View deal[\s\S]*Check on eBay/);
});

test("TCGplayer comes first in the home page's ads and in the last looked at bar", () => {
  const home = read("src/components/HomeAdsKit.tsx");
  before(home, '["tcg", tcg]', '["ebay", ebay]');
  before(home, '<Case shop="tcg"', '<Case shop="ebay"');
  const link = { href: "x", price: "$1" };
  assert.deepEqual(lookedLinks({ key: "k", name: "n", image: "i", page: "/", ebay: link, tcgplayer: link }).map((l) => l.shop), ["tcgplayer", "ebay"]);
});

test("TCGplayer's row no longer glows for half the visitors (tg1 ended)", () => {
  assert.match(read("src/lib/xp.ts"), /id: "tg1"[^\n]*end: "2026-12-30/);
});

test("side rails: eBay on the left with a solid button, TCGplayer on the right; the strip under the title takes turns, TCGplayer first", async () => {
  const rails = read("src/components/GutterAds.tsx");
  before(rails, 'side="left" shop="ebay"', 'side="right" shop="tcg"');
  assert.match(rails, /View deal/);
  const strip = read("src/components/TitleAds.tsx");
  before(strip, "ebay.map(", "tcg.map(");
  assert.match(strip, /!own && live\.length >= EACH/, "a set's own page keeps to that set");
  const { takeTurns } = await import("../src/components/ebay-tiles");
  assert.deepEqual(takeTurns(["e1", "e2"], ["t1", "t2", "t3"]), ["e1", "t1", "e2", "t2", "t3"]);
  assert.match(strip, /casesFirst\(e\.live/);
  assert.match(rails, /casesFirst\(e\.live/);
});
