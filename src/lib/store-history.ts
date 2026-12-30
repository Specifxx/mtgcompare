// STORE-ONLY daily price history (2026-12-17, Market Insights): the cheapest in-stock price at INDEPENDENT STORES only, and how many
// stores have it in stock, per product per market. Same change-point format as lib/price-history.ts (data/public/price-history.json),
// which it sits beside as data/public/store-history.json.
//
// WHY A SECOND FILE. price-history.json's US price includes TCGplayer's marketplace listing (ProductStat.lowestPriceCents), and
// TCGplayer's API terms allow its data only for promoting TCGplayer: no derivative works, nothing commercialised. eBay's API Licence
// (9.5, 9.10) forbids using eBay content "to suggest or model prices" or for machine learning, and Amazon's API prices may not be
// stored at all. Market Insights (lib/insights.ts) is a Premium feature, so it is built ONLY from prices we read from stores' own
// public pages. Never add a marketplace (TCGplayer, eBay, Amazon, Cardmarket) to these rows: tests/insights.test.ts pins it.
//
// Written by scripts/export-public-data.ts after each import (storeRows from the Offer table); seeded from the offers.json snapshots
// in git by scripts/backfill-store-history.ts. Public prices only, nothing about visitors.
import fs from "node:fs";
import path from "node:path";
import { publicDataDir } from "./public-data/format";
import { type PriceHistory, type TodayRow } from "./price-history";

export const STORE_HISTORY_FILE = "store-history.json";

/** Stores that are marketplaces or partner APIs, never an independent store's own page. */
export const NOT_A_STORE = /^(?:tcgplayer|ebay|amazon|cardmarket|fetch(?:tcg)?)(?:[_-].*)?$/i;

export interface OfferLike {
  productId: string;
  store: string;
  market: string;
  priceCents: number | null;
  inStock?: boolean | null;
}

/** Today's store-only rows: per product and market, the cheapest in-stock independent-store price and how many such stores. */
export function storeRows(products: readonly { id: string; slug: string }[], offers: readonly OfferLike[]): TodayRow[] {
  const slugOf = new Map(products.map((p) => [p.id, p.slug]));
  const by = new Map<string, { market: string; slug: string; min: number; n: number }>();
  for (const o of offers) {
    if (!o.inStock || NOT_A_STORE.test(o.store) || !Number.isInteger(o.priceCents) || (o.priceCents as number) <= 0) continue;
    const slug = slugOf.get(o.productId);
    if (!slug) continue;
    const k = `${o.market}|${slug}`;
    const cur = by.get(k);
    if (cur) {
      cur.min = Math.min(cur.min, o.priceCents as number);
      cur.n++;
    } else by.set(k, { market: o.market, slug, min: o.priceCents as number, n: 1 });
  }
  // A listed product with no store in stock today is written as [day, null, 0] by updatePriceHistory (it was seen before).
  return [...by.values()].map((v) => ({ market: v.market, slug: v.slug, cents: v.min, stores: v.n }));
}

let cached: { file: string; mtimeMs: number; h: PriceHistory | null } | null = null;

export function readStoreHistory(dir = publicDataDir()): PriceHistory | null {
  const file = path.join(dir, STORE_HISTORY_FILE);
  try {
    const { mtimeMs } = fs.statSync(file);
    if (cached && cached.file === file && cached.mtimeMs === mtimeMs) return cached.h;
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as PriceHistory;
    const h = j && j.v === 1 && typeof j.since === "number" && typeof j.through === "number" && j.series && typeof j.series === "object" ? j : null;
    cached = { file, mtimeMs, h };
    return h;
  } catch {
    return null;
  }
}

/** Days of the shops' own prices recorded for a product (0 without two different days of a price): what a longer chart range may offer. */
export function storeDaysRecorded(market: string, slug: string, h: PriceHistory | null = readStoreHistory()): number {
  const pts = h?.series[market]?.[slug];
  if (!h || !pts?.some((p) => p[1] != null)) return 0;
  return h.through - pts[0][0] + 1;
}
