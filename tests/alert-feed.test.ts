import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildAlertFeed, ALERT_SITE_KEY, feedIsDeal } from "../src/lib/alert-feed";
import { isDeal } from "../src/lib/deals";
import { parseAmount, suggestTarget, ALERT_SERVICE } from "../src/components/PriceAlertForm";

// Price alerts through RiftCompare's shared service (DECISIONS.md, 2026-11-02).

test("the feed carries each product's open price per market and the site's own deals", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "feed-"));
  fs.writeFileSync(path.join(dir, "products.json"), JSON.stringify([{ id: "p1", slug: "box", name: "Box", productType: "Play Booster Box", setCode: null }, { id: "p2", slug: "none", name: "None", productType: "Bundle", setCode: null }]));
  fs.writeFileSync(
    path.join(dir, "product-stats.json"),
    JSON.stringify([
      { productId: "p1", market: "US", lowestPriceCents: 10000, inStockStores: 4, listedStores: 5, marketplaceOpen: true, medianOpenCents: 14000 },
      { productId: "p1", market: "AU", lowestPriceCents: null, inStockStores: 0, listedStores: 0, marketplaceOpen: false, medianOpenCents: null },
      { productId: "p2", market: "US", lowestPriceCents: null, inStockStores: 0, listedStores: 1, marketplaceOpen: false, medianOpenCents: null },
    ]),
  );
  const f = buildAlertFeed(dir, new Date("2026-11-02T00:00:00Z"));
  assert.equal(f.site, ALERT_SITE_KEY);
  assert.deepEqual(f.items, { p1: { n: "Box", u: "/{r}/p/box", p: { US: 10000 } } });
  assert.deepEqual(f.deals, [{ n: "Box", u: "/us/p/box", r: "US", p: 10000, ref: 14000, refLabel: "store median" }]);
});

test("an alert set on a page that joined another product's finds its product under the new id (2026-12-22)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "feed-"));
  const product = (id: string, slug: string) => ({ id, slug, name: slug, productType: "Secret Lair Drop", setCode: null });
  fs.writeFileSync(path.join(dir, "products.json"), JSON.stringify([product("p1", "beyond-vault-33"), product("p2", "cats-of-chaos")]));
  fs.writeFileSync(path.join(dir, "product-stats.json"), JSON.stringify([{ productId: "p1", market: "US", lowestPriceCents: 3999, inStockStores: 9, listedStores: 9, marketplaceOpen: false, medianOpenCents: 3999 }]));
  // Two pages that joined it, one from before ids were kept, one whose product is not listed today, and a culled product.
  fs.writeFileSync(path.join(dir, "culled.json"), JSON.stringify({ "vault-33-wpn": "p:beyond-vault-33:old1", "vault-33-sld": "p:beyond-vault-33:old2", "older-vault": "p:beyond-vault-33", "gone-drop": "p:not-listed:old3", "one-shop-drop": "secret-lair" }));
  const f = buildAlertFeed(dir, new Date("2026-12-22T00:00:00Z"));
  assert.deepEqual(f.moved, { old1: "p1", old2: "p1" });
  assert.deepEqual(Object.keys(f.items), ["p1"], "an old id is never an item: the weekly email would read it as a second product");
});

test("the form posts only to the shared service and parses prices strictly", () => {
  assert.equal(ALERT_SERVICE, "https://riftcompare.com/api/sister-alerts");
  assert.equal(parseAmount("45"), 4500);
  assert.equal(parseAmount("£12,50"), 1250);
  assert.equal(parseAmount("abc"), null);
  assert.equal(suggestTarget(13999), 12500);
  const src = fs.readFileSync("src/components/PriceAlertForm.tsx", "utf8");
  assert.ok(!/localStorage|document\.cookie/.test(src));
  assert.match(src, /JSON\.stringify\(\{ site, productId, region, email: [^}]*targetCents \}\)/);
  assert.match(fs.readFileSync("src/app/alert-feed.json/route.ts", "utf8"), /export const dynamic = "force-static";/);
});

test("the feed's deal bar is deals.ts isDeal", () => {
  for (const [lo, med, n, type, market] of [[100_00, 140_00, 4, "Play Booster Box", "US"], [100_00, 105_00, 4, "Play Booster Box", "US"], [100_00, 300_00, 4, "Bundle", "AU"], [500, 800, 5, "Bundle", "UK"], [100_00, 140_00, 2, "Bundle", "US"], [20_95, 34_99, 66, "Scene Box", "US"], [18_00, 30_00, 4, "Secret Lair Drop", "US"]] as const) {
    const card = { slug: "x", name: "x", productType: type, setCode: null, imageUrl: null, lowestPriceCents: lo, inStockStores: n, listedStores: n, marketplaceOpen: false, medianOpenCents: med, releaseDate: null };
    assert.equal(feedIsDeal({ lowestPriceCents: lo, medianOpenCents: med, inStockStores: n, market }, type), isDeal(card, market), `${lo}/${med}/${n}/${type}`);
  }
});

test("the weekly price drops box is opt-in: unticked, and sent only as the visitor left it (2026-11-08)", () => {
  const src = fs.readFileSync("src/components/PriceAlertForm.tsx", "utf8");
  assert.match(src, /<input type="checkbox" name="weekly" style=\{\{ marginTop: 3 \}\} \/>/);
  assert.ok(!/defaultChecked|checked=/.test(src), "never pre-ticked");
  assert.match(src, /const weekly = f\.get\("weekly"\) === "on";/);
});
