import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packTileTcg, tileTcgUrl } from "../src/lib/tile-tcg";
import { XP_TESTS } from "../src/lib/xp";

test("tt1 pack: a TCGplayer product URL is kept as its id, the cheaper offer wins, a zero price is dropped", () => {
  const p = packTileTcg([
    { slug: "a", priceCents: 5000, url: "https://www.tcgplayer.com/product/624679/magic-the-gathering-booster-box" },
    { slug: "a", priceCents: 4500, url: "https://www.tcgplayer.com/product/624680?Language=English" },
    { slug: "b", priceCents: 0, url: "https://www.tcgplayer.com/product/1" },
    { slug: "c", priceCents: 999, url: "https://www.tcgplayer.com/search/pokemon/product?q=x" },
  ]);
  assert.deepEqual(p, { a: [4500, "624680"], c: [999, "https://www.tcgplayer.com/search/pokemon/product?q=x"] });
});

test("tt1 URL: only https tcgplayer.com, never a look-alike host", () => {
  assert.equal(tileTcgUrl("624680"), "https://www.tcgplayer.com/product/624680");
  assert.equal(tileTcgUrl("https://evil.example/tcgplayer.com"), null);
  assert.equal(tileTcgUrl("https://tcgplayer.com.evil.com/x"), null);
  assert.equal(tileTcgUrl("http://www.tcgplayer.com/product/1"), null);
});

test("tt1 is a two-arm holdout test of 14 days, and the tile line sits outside the tile's link and only in the on arm", () => {
  const t = XP_TESTS.find((x) => x.id === "tt1");
  assert.ok(t);
  assert.deepEqual([...t.arms], ["off", "on"]);
  // Cut 21 Dec 2026 by the cut rule (buy clicks 49% lower): it ends early, never later than its planned 14 days.
  assert.ok((Date.parse(t.end) - Date.parse(t.start)) / 864e5 <= 14);
  assert.equal(t.end, "2026-12-21T02:00:00Z");
  const card = readFileSync(new URL("../src/components/ProductCard.tsx", import.meta.url), "utf8");
  const tail = card.slice(card.lastIndexOf("</Link>"));
  assert.match(tail, /<XpShow id="tt1" arm="on">\s*<TileTcg/);
  assert.match(tail, /region === "us"/);
  const line = readFileSync(new URL("../src/components/TileTcg.tsx", import.meta.url), "utf8");
  assert.match(line, /rel=\{REL_SPONSORED\}/);
  assert.match(line, />Ad</);

});
