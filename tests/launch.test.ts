import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ALERT_SITE_KEY, buildAlertFeed } from "../src/lib/alert-feed";
import { inLaunchWindow, launchAlertId, LAUNCH_WINDOW_DAYS } from "../src/lib/launch";
import { LAUNCH_SITE_KEY } from "../src/components/LaunchAlert";
import { launchRows } from "../src/components/LaunchBoard";
import type { MtgSet } from "../src/lib/sets";

// Launch fortnight (owner, 2026-12-21).
const SET: MtgSet = { code: "nau", name: "Nauctis", slug: "nauctis", series: "core", releaseDate: "2027-02-05", logo: null } as MtgSet;

test("the launch alert's site key is the feed's", () => assert.equal(LAUNCH_SITE_KEY, ALERT_SITE_KEY));

test("launch window: from the street date for LAUNCH_WINDOW_DAYS", () => {
  assert.equal(inLaunchWindow(SET, new Date("2027-02-04T23:00:00Z")), false);
  assert.equal(inLaunchWindow(SET, new Date("2027-02-05T00:00:00Z")), true);
  assert.equal(inLaunchWindow(SET, new Date(Date.parse("2027-02-05T00:00:00Z") + LAUNCH_WINDOW_DAYS * 86_400_000)), false);
});

test("the feed carries launch:<set> only after release, from the Play Booster Box in stock", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "launchfeed-"));
  fs.writeFileSync(path.join(dir, "products.json"), JSON.stringify([
    { id: "b", slug: "nau-box", name: "Nauctis Play Booster Box", productType: "Play Booster Box", setCode: "nau" },
    { id: "c", slug: "nau-cbox", name: "Nauctis Collector Booster Box", productType: "Collector Booster Box", setCode: "nau" },
  ]));
  fs.writeFileSync(path.join(dir, "product-stats.json"), JSON.stringify([
    { productId: "b", market: "US", lowestPriceCents: 14999, inStockStores: 3, listedStores: 5, marketplaceOpen: false, medianOpenCents: null },
    { productId: "c", market: "US", lowestPriceCents: 9999, inStockStores: 1, listedStores: 1, marketplaceOpen: false, medianOpenCents: null },
    { productId: "b", market: "AU", lowestPriceCents: 25000, inStockStores: 0, listedStores: 2, marketplaceOpen: false, medianOpenCents: null },
  ]));
  assert.equal(buildAlertFeed(dir, new Date("2027-01-20T00:00:00Z"), [SET]).items[launchAlertId("nau")], undefined, "pre-orders never fire it");
  assert.deepEqual(buildAlertFeed(dir, new Date("2027-02-06T00:00:00Z"), [SET]).items[launchAlertId("nau")], {
    n: "Nauctis Play Booster Box (in stock after release)",
    u: "/{r}/preorders/nauctis",
    p: { US: 14999 },
  });
});

test("launch board: stores in the counts, a marketplace never counted as a store", () => {
  const now = Date.parse("2027-02-05T12:00:00Z");
  const seen = new Date(now - 3600_000).toISOString();
  const o = (store: string, priceCents: number, inStock: boolean, marketplace = false) => ({ store, storeName: store, storeHost: store, title: "", url: "https://x", priceCents, inStock, lastSeen: seen, marketplace });
  const rows = launchRows(
    [{ product: { slug: "nau-box", name: "Nauctis Play Booster Box", productType: "Play Booster Box" } as never, offers: [o("tcgplayer", 13000, true, true), o("a", 15000, true), o("b", 14000, false)] }],
    () => null,
    now,
  );
  assert.deepEqual(rows, [{ slug: "nau-box", name: "Nauctis Play Booster Box", inStock: 1, soldOut: 1, lowestCents: 13000, msrpCents: null }]);
});
