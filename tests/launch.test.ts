import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ALERT_SITE_KEY, buildAlertFeed } from "../src/lib/alert-feed";
import { guideLaunchSet, HOME_ROW_DAYS, inLaunchWindow, launchAlertId, launchAlertMet, launchRowSet, LAUNCH_WINDOW_DAYS } from "../src/lib/launch";
import { LAUNCH_SITE_KEY } from "../src/components/LaunchAlert";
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

// The board itself is the pre-order page's price list: tests/set-price-list.test.ts.
test("after release the alert is offered only while what it waits for is not already on the board", () => {
  assert.equal(launchAlertMet(undefined, null), false, "no store has the box: worth an email");
  assert.equal(launchAlertMet(20500, null), true, "no MSRP published: any store with the box in stock is what the alert promises");
  assert.equal(launchAlertMet(16500, 16164), false, "in stock, still over MSRP");
  assert.equal(launchAlertMet(16164, 16164), true);
});

test("the sign-up row stands on the home page, a coming set's guides and its set page, until release day", () => {
  const day = (n: number) => new Date(Date.parse("2027-02-05T00:00:00Z") - n * 86_400_000);
  for (const place of ["home", "guide", "set"] as const) {
    assert.equal(launchRowSet("nau", place, day(20))?.code, "nau");
    assert.equal(launchRowSet("nau", place, day(0)), null, "the pre-order page has it from release day");
  }
  assert.equal(launchRowSet("nau", "home", day(HOME_ROW_DAYS + 2)), null, "too far off for the home page");
  assert.equal(launchRowSet(null, "home", day(20)), null);
  assert.equal(guideLaunchSet("nauctis-card-gallery", day(20), [SET]), "nau");
  assert.equal(guideLaunchSet("nauctis-card-gallery", day(0), [SET]), null);
  assert.equal(guideLaunchSet("nauctis-card-gallery", day(20), [{ ...SET, slug: "nauctis-the-sunken-realm", shortNames: ["Nauctis"] }]), "nau", "a guide is named by the set's short name");
  assert.equal(guideLaunchSet("best-boxes-to-buy", day(20), [SET]), null);
  const src = (f: string) => fs.readFileSync(f, "utf8");
  const home = src("src/app/[region]/page.tsx");
  assert.ok(home.indexOf("<LaunchAlertRow") > home.indexOf("<HomeMoving"), "under the prices, never above them");
  assert.match(src("src/app/[region]/guides/[slug]/page.tsx"), /<LaunchAlertRow setCode=\{guideLaunchSet\(g\.slug\)\} r=\{r\} place="guide"/);
  assert.match(src("src/app/[region]/sets/[set]/page.tsx"), /<LaunchAlertRow setCode=\{s\.code\} r=\{r\} place="set"/);
});
