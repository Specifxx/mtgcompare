// The free public price file (competitor scan, 2026-11-08; Scryfall's model: free data, credited with a link, is
// how a price site gets used by bots, deck tools and blogs). Served as the static file /prices.json
// (src/app/prices.json/route.ts), built once per deploy, so no function runs for it and only a release changes it.
//
// INDEPENDENT STORES' OWN PRICES ONLY (owner, 2026-12-29): never TCGplayer, eBay or Amazon, whose prices are not ours to hand on, and
// never converted. A product's stat (ProductStat.lowestPriceCents) is TCGplayer's in the US whenever TCGplayer is the cheapest, so
// where TCGplayer sells it the price comes from the store-only history (lib/store-history.ts), and a product no store has in stock
// has no price here. Our own collection page keeps valuing by the price our product pages show: /collection-prices.json.
import fs from "node:fs";
import path from "node:path";
import { readPriceHistory, weekAgoCents } from "./price-history";
import { buildAlertFeed } from "./alert-feed";
import { publicDataDir } from "./public-data/format";
import { REGION_LIST } from "./regions";
import { SITE_NAME, SITE_URL } from "./site";
import { readStoreHistory } from "./store-history";

export interface PriceApi {
  version: 1;
  source: string;
  home: string;
  licence: string;
  attribution: { text: string; url: string; html: string };
  generatedAt: string;
  /** market code to ISO 4217 currency */
  currency: Record<string, string>;
  products: { id: string; name: string; prices: Record<string, { cents: number; url: string }> }[];
}

export const PRICE_API_PATH = "/prices.json";

export function attributionHtml(): string {
  return `<a href="${SITE_URL}">Prices from ${SITE_NAME}</a>`;
}

/**
 * The cheapest in-stock price at an independent store, or null. `storeCents` is today's store-only low. One below the stat is a listing
 * the product page refused (too old, or a store that lists but doesn't sell), so it is left out here too.
 */
export function storeOnlyCents(stat: { lowestPriceCents: number | null; marketplaceOpen: boolean }, storeCents: number | null | undefined): number | null {
  const low = stat.lowestPriceCents;
  if (!low || low <= 0) return null;
  if (!stat.marketplaceOpen) return low;
  return storeCents && storeCents >= low ? storeCents : null;
}

/** `dir` is the public data folder (tests pass a fixture); the route reads the deploy's own data/public. */
export function buildPriceApi(now = new Date(), dir = publicDataDir()): PriceApi {
  const read = <T,>(file: string): T => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as T;
  const series = readStoreHistory(dir)?.series;
  const products = new Map(read<{ id: string; slug: string; name: string }[]>("products.json").map((p) => [p.id, { ...p, prices: {} as PriceApi["products"][number]["prices"] }]));
  for (const s of read<{ productId: string; market: string; lowestPriceCents: number | null; marketplaceOpen: boolean }[]>("product-stats.json")) {
    const p = products.get(s.productId);
    const cents = p && storeOnlyCents(s, series?.[s.market]?.[p.slug]?.at(-1)?.[1]);
    if (p && cents) p.prices[s.market] = { cents, url: `${SITE_URL}/${s.market.toLowerCase()}/p/${p.slug}` };
  }
  return {
    version: 1,
    source: SITE_NAME,
    home: SITE_URL,
    licence: `Free for any use, including commercial, if you show a visible link to ${SITE_URL} wherever the prices appear.`,
    attribution: { text: `Prices from ${SITE_NAME}`, url: SITE_URL, html: attributionHtml() },
    generatedAt: now.toISOString(),
    currency: Object.fromEntries(REGION_LIST.map((r) => [r.market, r.currency])),
    products: [...products.values()]
      .filter((p) => Object.keys(p.prices).length)
      .map(({ id, name, prices }) => ({ id, name, prices }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export const COLLECTION_PRICES_PATH = "/collection-prices.json";

/**
 * What /collection and the profile value a member's items by: the price our own product pages show, TCGplayer's included in the US.
 * For our pages only: not offered for reuse, not open to other origins, and no document points to it.
 */
export function buildCollectionPrices(now = new Date(), dir?: string): { products: { id: string; u: string; prices: Record<string, { cents: number; w?: number }> }[] } {
  const history = readPriceHistory(dir);
  return {
    products: Object.entries(buildAlertFeed(dir, now).items).map(([id, it]) => {
      const u = it.u.replace("/{r}/p/", "");
      return {
        id,
        u,
        prices: Object.fromEntries(
          Object.entries(it.p).map(([m, cents]) => {
            const w = history && weekAgoCents(history, m, u);
            return [m, w ? { cents, w } : { cents }];
          }),
        ),
      };
    }),
  };
}
