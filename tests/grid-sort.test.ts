// The bar over a product list says the order the list is really in, and a price filter covers the whole list (23 December 2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GRID_SORTS, PRICE_BANDS, bandKey, bandLabel, gridKeep, gridOrder, inBand, listedSort, ownSort, type GridItem } from "../src/lib/grid-sort";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const item = (i: number, price: number | null, set = ""): GridItem => ({ i, price, pack: null, under: null, date: null, set, era: "", lang: "" });

test("a list is called cheapest first only when it is", () => {
  assert.equal(ownSort([999, 999, 15000, null, null]), "price"); // a type page: in stock by price, then what has none
  assert.equal(ownSort([15899, 49999, 10999]), "listed"); // a set page: by kind of product
  assert.equal(ownSort([999, null, 15000]), "listed"); // a price after a gap is out of order
  assert.equal(ownSort([null, null]), "listed");
  assert.deepEqual(["set", "browse", "deals"].map((s) => listedSort(s).label), ["Recommended", "Recommended", "Biggest saving"]);
  assert.ok(!GRID_SORTS.some((s) => s.key === "listed"), "offered only where the list has an order of its own");
});

test("the page's own order leaves the cards where they are, and picking the price moves them", () => {
  const items = [item(0, 15899), item(1, null), item(2, 10999)];
  assert.deepEqual(gridOrder(items, "listed").map((x) => x.i), [0, 1, 2]);
  assert.deepEqual(gridOrder(items, "price").map((x) => x.i), [2, 0, 1]);
});

test("the price bands meet without a gap or an overlap, and what has no price is in none", () => {
  for (const cents of [1, 4999, 5000, 9999, 10000, 25000, 49999, 50000, 900000]) assert.equal(PRICE_BANDS.filter((b) => inBand(cents, b)).length, 1, String(cents));
  assert.ok(!PRICE_BANDS.some((b) => inBand(null, b)));
  assert.ok(gridKeep(item(0, 4999), { band: PRICE_BANDS[0] }) && !gridKeep(item(0, 5000), { band: PRICE_BANDS[0] }));
  assert.deepEqual(PRICE_BANDS.map(bandKey), ["0-50", "50-100", "100-250", "250-500", "500-up"]);
  assert.deepEqual([0, 1, 4].map((i) => bandLabel(PRICE_BANDS[i], "US")), ["Under $50", "$50 to $100", "$500 and up"]);
  for (const m of ["AU", "UK", "CA", "EU", "SG"]) assert.match(bandLabel(PRICE_BANDS[1], m), /^\D*50\D* to \D*100\D*$/, m);
});

test("on the browse page the search bar alone sorts and picks the set and the price, over every product", () => {
  const bar = src("components/GridControls.tsx");
  assert.match(bar, /const sortNow: GridSort = nested \|\| /, "the second bar leaves the order alone");
  assert.match(bar, /\{!nested && \(\s*<label[^>]*>\s*Sort/);
  assert.match(bar, /\{!nested && sets\.length > 1 && \(/);
  assert.match(bar, /\{!nested && \(\s*<select\s*aria-label="Price"/);
  const browse = src("components/BrowseGrid.tsx");
  assert.match(browse, /const any = !!\(qOn \|\| type \|\| set \|\| band \|\|/, "a price loads the whole list, as the other filters do");
  assert.match(browse, /p\.set\("price", band\)/, "and is in the address, so the view can be shared");
});
