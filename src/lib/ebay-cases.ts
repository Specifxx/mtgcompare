// The popular sealed cases our own import already holds a live eBay listing for (owner, 2026-12-31: "More booster boxes and cases need buy
// click links pls … Cases first as well. Big ticket items"). The import's generic "sealed" feed never held one: its search asks for boxes.
// Every case has a feed of its own, though, so the "sealed" answer (lib/ebay-read.ts listingsFor) takes the most looked-at cases' own
// listings from the files. No eBay call, no new search. One listing a case, held to the same price band as the case's own page.
import type { ListingRow } from "./ebay-read";
import { casesFirst, isCaseName, CASE_AD_MAX_CENTS } from "./case-first";
import { MARKETPLACES, type MarketplaceId } from "./ebay-context";
import { ebayFloorFor, pickListing } from "./ebay-offer-row";
import { HOME_DEMAND } from "./home-demand";
import { CLICK_WEIGHT, demandOf } from "./home-rank";
import { publicRows, publicRowsBy } from "./public-data/store";
import { tcgMarketCents } from "./tcg-market";

/** Cases in one answer. */
export const CASE_ROWS = 6;

const MARKET_OF: Record<MarketplaceId, string> = { EBAY_US: "US", EBAY_GB: "UK", EBAY_CA: "CA", EBAY_AU: "AU", EBAY_DE: "EU" };

export function caseRowsFromFiles(marketplace: MarketplaceId, cutoff: Date, safe: (r: ListingRow) => boolean): ListingRow[] {
  const market = MARKET_OF[marketplace];
  const currency = MARKETPLACES[marketplace].currency;
  const cases = publicRows("Product")
    .filter((p) => /\bCase$/.test(String(p.productType)))
    .map((p) => {
      const slug = String(p.slug);
      const [views, clicks] = demandOf({ pathSuffix: `/p/${slug}`, clickKey: slug }, HOME_DEMAND);
      return { id: String(p.id), slug, pop: views + clicks * CLICK_WEIGHT };
    })
    .sort((a, b) => b.pop - a.pop);
  const out: ListingRow[] = [];
  for (const c of cases) {
    if (out.length >= CASE_ROWS) break;
    const rows = publicRowsBy("EbayListing", "feed", [`${marketplace}|item:${c.id}`])
      .map((r) => r as unknown as ListingRow)
      .filter((r) => r.fetchedAt.getTime() >= cutoff.getTime() && r.currency === currency && isCaseName(r.title) && Number(r.priceValue) * 100 <= CASE_AD_MAX_CENTS && safe(r));
    if (!rows.length) continue;
    const stat = publicRowsBy("ProductStat", "productId", [c.id]).find((s) => s.market === market);
    const tcg = tcgMarketCents(c.slug, currency);
    const low = (stat?.lowestPriceCents as number | null | undefined) ?? tcg;
    if (!low) continue; // no price of ours to hold it against
    const floor = ebayFloorFor(low, currency, (stat?.medianOpenCents as number | null | undefined) ?? null, Number(stat?.inStockStores ?? 0), tcg);
    const pick = pickListing(rows.map((r) => ({ r, title: r.title, price: { value: r.priceValue, currency: r.currency } })), floor);
    if (pick) out.push({ ...pick.r, fetchedAt: new Date(pick.r.fetchedAt.getTime()) });
  }
  return out;
}

/** The "sealed" rows with the cases dealt in first, a box between each. */
export const withCases = (rows: readonly ListingRow[], cases: readonly ListingRow[]): ListingRow[] =>
  casesFirst([...cases, ...rows.filter((r) => !cases.some((c) => c.itemId === r.itemId))], (r) => r.title, (r) => Number(r.priceValue) * 100);
