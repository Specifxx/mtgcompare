// "Best Magic sets to buy" (2027-01-01): it picks by rule, never on one shop's odd price, and the pages Google already shows link to it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { setsAnswer, partsText } from "../src/lib/answer-lines";
import type { ProductCardData } from "../src/lib/data";
import { outline, recentOf } from "../src/content/guides/best-magic-sets-to-buy";
import type { GuideData } from "../src/content/guides/data";
import { REGIONS } from "../src/lib/regions";

(globalThis as { React?: unknown }).React = React; // the guides' JSX, as Next compiles it
const NOW = new Date("2027-01-01T12:00:00Z");
const [newStd, oldStd] = recentOf("Standard", NOW);
const [ub] = recentOf("Universes Beyond", NOW);
const box = (setCode: string, lowestPriceCents: number, inStockStores: number) =>
  ({ slug: `${setCode}-box`, name: `${setCode} Play Booster Box`, productType: "Play Booster Box", setCode, lowestPriceCents, inStockStores, imageUrl: null }) as unknown as ProductCardData;
const data = (boxes: ProductCardData[]) => ({ checked: NOW.toISOString(), today: "2027-01-01", byType: { "Play Booster Box": boxes }, topCards: { [ub.code]: [{ n: "Big Card", v: 50000 }] } }) as unknown as GuideData;

test("the picks are the newest set of each kind and the cheapest box, at three or more stores", () => {
  const o = outline(REGIONS.us, data([box(newStd.code, 12000, 6), box(oldStd.code, 9900, 5), box(ub.code, 15000, 4)]), NOW);
  const line = partsText(o.answer!);
  assert.match(line, /^Best Magic sets to buy in the US/);
  assert.ok(line.includes(`to play at a store, ${newStd.name}, $120`), line);
  assert.ok(line.includes(`for a franchise, ${ub.name}, $150`), line);
  assert.ok(line.includes(`cheapest box, ${oldStd.name}, $99`), line);
  assert.equal(o.sections[0].id, "picks");
});

test("one shop's low price is never a pick, and no stock means no answer line", () => {
  const o = outline(REGIONS.us, data([box(newStd.code, 12000, 6), box(oldStd.code, 1000, 1)]), NOW);
  assert.ok(!partsText(o.answer!).includes(oldStd.name));
  assert.deepEqual(setsAnswer(REGIONS.us, { play: null, franchise: null, value: null }, NOW.toISOString()), []);
  assert.notEqual(outline(REGIONS.us, data([]), NOW).sections[0].id, "picks");
});

test("the pages Google shows for neighbouring searches link to it", () => {
  for (const f of ["src/content/guides/best-magic-product-for-beginners.tsx", "src/app/[region]/sets/page.tsx", "src/app/[region]/cheapest-packs/page.tsx"])
    assert.ok(readFileSync(new URL(`../${f}`, import.meta.url), "utf8").includes("best-magic-sets-to-buy"), f);
});
