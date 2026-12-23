// The browse page's own bar holds every filter, and each covers every product of the region (23 December 2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isSeries, openView, pctUnder, saveView, seriesIn, seriesKey, seriesOf } from "../src/lib/browse-filters";
import type { ProductCardData } from "../src/lib/data";
import { SERIES_ORDER, SETS } from "../src/lib/sets";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const setOf = (series: string) => SETS.find((s) => s.series === series)!.code;

test("a kind of set has one key in the address, and only the kinds the region sells are offered, in the sets page's order", () => {
  assert.equal(seriesKey("Masters & Horizons"), "masters-horizons");
  assert.equal(new Set(SERIES_ORDER.map(seriesKey)).size, SERIES_ORDER.length);
  assert.ok(isSeries("universes-beyond") && !isSeries("Universes Beyond") && !isSeries(null) && !isSeries(""));
  const products = [{ setCode: setOf("Commander") }, { setCode: setOf("Standard") }, { setCode: null }, { setCode: "no-such-set" }];
  assert.deepEqual(products.map(seriesOf), ["commander", "standard", "", ""]);
  assert.deepEqual(seriesIn(products).map((s) => s.label), ["Standard", "Commander"]);
});

test("a price counts as under the median only where the card says so: three stores, 10% or more", () => {
  const card = (lowestPriceCents: number, medianOpenCents: number, inStockStores: number) => ({ lowestPriceCents, medianOpenCents, inStockStores, listedStores: inStockStores }) as unknown as ProductCardData;
  assert.equal(pctUnder(card(8000, 10000, 5)), 20);
  assert.equal(pctUnder(card(8000, 10000, 2)), null);
  assert.equal(pctUnder(card(9500, 10000, 5)), null);
  assert.equal(pctUnder(card(11000, 10000, 5)), null);
});

test("a saved view opens as it was kept, one from the second bar keeps its kind of set and floor, and a broken one opens nothing", () => {
  assert.deepEqual(openView(saveView("type=play-booster-boxes&price=0-50", 20)), { query: "type=play-booster-boxes&price=0-50", floor: 20 });
  assert.deepEqual(openView('{"s":"listed","f":{"era":"Universes Beyond"},"u":10}'), { query: "series=universes-beyond", floor: 10 });
  assert.deepEqual(openView('{"s":"listed","f":{},"u":15}'), { query: "", floor: 0 });
  for (const bad of ["", "null", "7", "{"]) assert.equal(openView(bad), null, bad);
});

test("one bar on the browse page: the phone's Filters sheet and the desktop's row offer the same, and no second bar is drawn", () => {
  assert.match(src("components/ProductGrid.tsx"), /\{tiles !== "browse" && <GridControls /);
  const page = src("components/BrowseGrid.tsx");
  assert.equal(page.match(/\{premiumPart\(\)\}/g)?.length, 2);
  assert.equal(page.match(/\{seriesSelect\(/g)?.length, 2);
  assert.doesNotMatch(page, />\s*More filters\s*</);
  for (const f of ["series", "floor"]) assert.match(page, new RegExp(`const any = [^\\n]*\\b${f}\\b`), `${f} loads the whole list`);
  assert.match(page, /p\.set\("series", series\)/, "and the kind of set is in the address, so the view can be shared");
});
