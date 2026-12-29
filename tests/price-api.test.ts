import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildCollectionPrices, buildPriceApi, storeOnlyCents } from "../src/lib/price-api";

// The free price file (competitor scan, 2026-11-08): independent stores' prices, absolute links, a file built at
// deploy, never a function.
test("prices.json carries each product's store price per market, with absolute links and currencies", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prices-"));
  fs.writeFileSync(path.join(dir, "products.json"), JSON.stringify([{ id: "p1", slug: "box", name: "Box", productType: "Booster Box", setCode: null }, { id: "p2", slug: "none", name: "None", productType: "Bundle", setCode: null }]));
  fs.writeFileSync(
    path.join(dir, "product-stats.json"),
    JSON.stringify([
      { productId: "p1", market: "US", lowestPriceCents: 10000, inStockStores: 4, listedStores: 5, marketplaceOpen: false, medianOpenCents: 14000 },
      { productId: "p1", market: "AU", lowestPriceCents: 15000, inStockStores: 2, listedStores: 2, marketplaceOpen: false, medianOpenCents: 15500 },
      { productId: "p2", market: "US", lowestPriceCents: null, inStockStores: 0, listedStores: 1, marketplaceOpen: false, medianOpenCents: null },
    ]),
  );
  const api = buildPriceApi(new Date("2026-11-08T00:00:00Z"), dir);
  assert.equal(api.products.length, 1);
  const [p] = api.products;
  assert.equal(p.prices.US.cents, 10000);
  assert.equal(p.prices.AU.cents, 15000);
  assert.match(p.prices.US.url, /^https:\/\/[^/]+\/us\/p\/box$/);
  assert.match(p.prices.AU.url, /\/au\/p\/box$/);
  assert.equal(api.currency.US, "USD");
  assert.equal(api.currency.AU, "AUD");
  assert.match(api.licence, /visible link/);
  assert.match(api.attribution.html, /^<a href="https:/);
});

test("prices.json is a static file open to every origin", () => {
  const route = fs.readFileSync("src/app/prices.json/route.ts", "utf8");
  assert.match(route, /export const dynamic = "force-static";/);
  assert.match(route, /Access-Control-Allow-Origin/);
});

test("prices.json never hands on TCGplayer's price: the cheapest store's stands in, or none", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prices-"));
  const put = (file: string, v: unknown) => fs.writeFileSync(path.join(dir, file), JSON.stringify(v));
  const product = (id: string) => ({ id, slug: `${id}-slug`, name: id, productType: "Booster Box", setCode: null });
  const stat = (productId: string, lowestPriceCents: number, inStockStores: number) => ({ productId, market: "US", lowestPriceCents, inStockStores, listedStores: 3, marketplaceOpen: true, medianOpenCents: null });
  put("products.json", ["shop-dearer", "only-tcg", "refused"].map(product));
  put("product-stats.json", [stat("shop-dearer", 9000, 2), stat("only-tcg", 5000, 0), stat("refused", 7000, 1)]);
  put("store-history.json", { v: 1, since: 1, through: 2, series: { US: { "shop-dearer-slug": [[1, 9900, 1], [2, 9500, 2]], "only-tcg-slug": [[1, 5200, 1], [2, null, 0]], "refused-slug": [[2, 4000, 1]] } } });
  const api = buildPriceApi(new Date("2026-12-29T00:00:00Z"), dir);
  assert.deepEqual(api.products.map((p) => [p.id, p.prices.US.cents]), [["shop-dearer", 9500]]);
  // Our own collection page still values all three by the price their product pages show.
  assert.deepEqual(buildCollectionPrices(new Date("2026-12-29T00:00:00Z"), dir).products.map((p) => p.prices.US.cents), [9000, 5000, 7000]);
  fs.rmSync(path.join(dir, "store-history.json"));
  assert.deepEqual(buildPriceApi(new Date("2026-12-29T00:00:00Z"), dir).products, [], "no store-only history, no price: never the marketplace's");
  assert.equal(storeOnlyCents({ lowestPriceCents: 100, marketplaceOpen: false }, null), 100);
});

test("every US price in the committed data's file is a price some independent store asks", () => {
  type Offer = { productId: string; store: string; market: string; priceCents: number; inStock: boolean };
  const offers = JSON.parse(fs.readFileSync("data/public/offers.json", "utf8")) as Offer[];
  const asked = new Set(offers.filter((o) => o.inStock && !/^(tcgplayer|ebay|amazon|cardmarket)/i.test(o.store)).map((o) => `${o.productId}|${o.market}|${o.priceCents}`));
  const bad = buildPriceApi().products.flatMap((p) => Object.entries(p.prices).filter(([m, x]) => !asked.has(`${p.id}|${m}|${x.cents}`)).map(([m]) => `${p.id} ${m}`));
  assert.deepEqual(bad, []);
});

test("the collection's own price file is not open to other origins and nothing public points to it", () => {
  const route = fs.readFileSync("src/app/collection-prices.json/route.ts", "utf8");
  assert.match(route, /export const dynamic = "force-static";/);
  assert.doesNotMatch(route, /Access-Control-Allow-Origin/);
  for (const f of ["src/app/llms.txt/route.ts", "src/app/(site)/about/page.tsx"]) assert.doesNotMatch(fs.readFileSync(f, "utf8"), /collection-prices/);
});
