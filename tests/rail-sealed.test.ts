import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

test("both TCGplayer rails start with the most popular: dealt alternately, five a side (owner, 2026-12-08)", async () => {
  const { splitSides } = await import("../src/components/GutterAds");
  assert.deepEqual(splitSides([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), { left: [1, 3, 5, 7, 9], right: [2, 4, 6, 8, 10] });
  assert.deepEqual(splitSides([1, 2, 3]), { left: [1, 3], right: [2] });
  assert.doesNotMatch(read("src/components/GutterAds.tsx"), /pastBanner|SKIP/, "no tile held back for the switched-off banners");
});

test("the rails read sealed TCGplayer tiles ranked by demand, not newest-set order", () => {
  const data = read("src/lib/data.ts");
  assert.match(data, /export async function railTcgplayerTiles[\s\S]*?rankItems\([\s\S]*?HOME_DEMAND,\s*\{ explore: false \}/);
  assert.match(read("src/app/[region]/layout.tsx"), /<GutterAds region=\{r\.region\} tiles=\{rail\} \/>/);
  assert.match(read("src/app/(site)/page.tsx"), /<SoftGutterAds tiles=\{gutterTiles\} \/>/);
});

test("strict popularity: views and buy clicks only, the value order breaks ties (owner, 2026-12-08)", () => {
  const s = readFileSync("src/lib/data.ts", "utf8");
  assert.match(s, /views \+ clicks \* CLICK_WEIGHT/);
  assert.match(s, /\.sort\(\(a, b\) => b\.p - a\.p\)/);
});
