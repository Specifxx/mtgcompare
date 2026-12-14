import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ALERT_SITE_KEY, buildAlertFeed } from "../src/lib/alert-feed";
import { HAND_SETS, SETS, type MtgSet } from "../src/lib/sets";
import {
  ANNOUNCED,
  recentUniversesBeyond,
  STAR_WARS_ALERT_ID,
  STAR_WARS_FAQ,
  starWarsIndexed,
  starWarsSets,
  ubRows,
  unfiledStarWarsStores,
} from "../src/lib/star-wars";
import { staticSitemap } from "../src/lib/sitemap";

// The MTG x Star Wars hub (lib/star-wars.ts, 2026-12-14).

const SW: MtgSet = { code: "sw1", name: "Star Wars", slug: "star-wars", series: "Universes Beyond", releaseDate: "2027-08-06", logo: null };

test("no Star Wars set is invented: none until Scryfall lists one, then found by name", () => {
  assert.equal(HAND_SETS.some((s) => /star\s*wars/i.test(s.name)), false, "a hand row would need a release date Wizards has not given");
  assert.deepEqual(starWarsSets([...SETS, SW]).map((s) => s.code), ["sw1"]);
  assert.deepEqual(starWarsSets([...SETS, { ...SW, code: "sw2", name: "Star Wars: A New Hope" }]).map((s) => s.code), ["sw2"]);
  assert.equal(starWarsSets([{ ...SW, name: "Star Trek" }]).length, 0);
});

test("the page never states a release date: only the announcement's own facts", () => {
  const all = [...ANNOUNCED.facts, ...ANNOUNCED.notYet, ...STAR_WARS_FAQ("the US", 2).map((f) => f.q + f.a)].join(" ");
  assert.ok(!/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+2027\b/i.test(all), "no month for 2027");
  const page = fs.readFileSync("src/app/[region]/star-wars/page.tsx", "utf8");
  assert.match(page, /Date not announced/);
});

test("indexed in the US only; the sitemap lists that one copy", () => {
  assert.equal(starWarsIndexed("us"), true);
  for (const r of ["au", "uk", "ca", "nz", "eu", "sg"]) assert.equal(starWarsIndexed(r), false);
  const urls = staticSitemap({}).map((u) => u.url).filter((u) => u.endsWith("/star-wars"));
  assert.deepEqual(urls.map((u) => new URL(u).pathname), ["/us/star-wars"]);
});

test("unfiled pre-order titles count distinct stores per market", () => {
  const m = unfiledStarWarsStores([
    { store: "a", market: "CA", title: "MTG Star Wars Collector Booster Box (Ships August 2027)" },
    { store: "a", market: "CA", title: "MTG Star Wars Bundle (Ships August 2027)" },
    { store: "b", market: "CA", title: "MTG - UNIVERSES BEYOND - STAR WARS BUNDLE (PRE-ORDER)" },
    { store: "c", market: "US", title: "Kamigawa Titanbreach Play Booster Box (pre-order)" },
  ]);
  assert.equal(m.get("CA"), 2);
  assert.equal(m.get("US"), undefined);
});

test("the Universes Beyond table: released UB sets, cheapest open product of each type, never a sold-out price", () => {
  const ub = recentUniversesBeyond("2026-12-14", 3);
  assert.ok(ub.length === 3 && ub.every((s) => s.series === "Universes Beyond" && s.releaseDate <= "2026-12-14"));
  const set = ub[0]!;
  const rows = ubRows([set], [
    { slug: "a", setCode: set.code, productType: "Play Booster Box", lowestPriceCents: 15000, inStockStores: 2, marketplaceOpen: false },
    { slug: "b", setCode: set.code, productType: "Play Booster Box", lowestPriceCents: 14000, inStockStores: 1, marketplaceOpen: false },
    { slug: "c", setCode: set.code, productType: "Bundle", lowestPriceCents: 3000, inStockStores: 0, marketplaceOpen: false },
    { slug: "d", setCode: set.code, productType: "Booster Pack", lowestPriceCents: 500, inStockStores: 3, marketplaceOpen: false },
  ]);
  assert.deepEqual(rows[0]!.cells, { "Play Booster Box": { slug: "b", cents: 14000, stores: 1 }, "Collector Booster Box": null, Bundle: null });
});

test("the alert feed carries the watch item only once a Star Wars product is priced", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "swfeed-"));
  fs.writeFileSync(path.join(dir, "products.json"), JSON.stringify([{ id: "p1", slug: "sw-box", name: "Star Wars Play Booster Box", productType: "Play Booster Box", setCode: "sw1" }, { id: "p2", slug: "sw-bundle", name: "Star Wars Bundle", productType: "Bundle", setCode: "sw1" }]));
  fs.writeFileSync(
    path.join(dir, "product-stats.json"),
    JSON.stringify([
      { productId: "p1", market: "US", lowestPriceCents: 16000, inStockStores: 2, listedStores: 2, marketplaceOpen: false, medianOpenCents: null },
      { productId: "p2", market: "US", lowestPriceCents: 6000, inStockStores: 1, listedStores: 1, marketplaceOpen: false, medianOpenCents: null },
      { productId: "p1", market: "AU", lowestPriceCents: null, inStockStores: 0, listedStores: 1, marketplaceOpen: false, medianOpenCents: null },
    ]),
  );
  const now = new Date("2027-05-01T00:00:00Z");
  assert.equal(buildAlertFeed(dir, now, SETS).items[STAR_WARS_ALERT_ID], undefined, "no Star Wars set: no item, every watch waits");
  assert.deepEqual(buildAlertFeed(dir, now, [...SETS, SW]).items[STAR_WARS_ALERT_ID], { n: "MTG Star Wars pre-orders", u: "/{r}/star-wars", p: { US: 6000 } });
});

test("the form is a restock watch on the shared service, with the feed's own site key and item id", () => {
  const src = fs.readFileSync("src/components/StarWarsAlert.tsx", "utf8");
  assert.match(src, /export const SW_SITE_KEY = "(\w+)";/);
  assert.equal(src.match(/export const SW_SITE_KEY = "(\w+)";/)![1], ALERT_SITE_KEY);
  assert.equal(src.match(/export const SW_ALERT_ID = "([^"]+)";/)![1], STAR_WARS_ALERT_ID);
  assert.match(src, /kind: "restock"/);
  assert.match(src, /ALERT_SERVICE/);
  assert.ok(!/localStorage|document\.cookie/.test(src));
  assert.ok(!/useEffect\(\(\) => \{\s*track/.test(src), "no event on mount");
});
