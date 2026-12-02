// The "Compare Magic sealed prices" landing page (src/app/[region]/compare-magic-sealed-prices): the data behind it, from the
// loaders the home and deals pages already use, so it reads nothing new. Every list is today's open products in this market,
// ranked by the same demand (lib/home-demand.ts: page views and buy clicks, last 28 and 7 days) the home shelf uses. There is
// no search log on this site by design, so the "popular" list is most-viewed-and-clicked, never claimed to be most-searched.
// Sealed data only: never the singles TCGplayer prices in lib/cards.ts.
import { dealsInMarket } from "./deals";
import { allRegionOverviews, homeRails, regionOverview, type ProductCardData, type RegionOverview } from "./data";
import { setCountsGrouped, type SetCount } from "./hub-data";
import { rankCards } from "./home-demand";
import { cardOpen } from "./compact";
import { priciestFirst } from "./feature-floor";
import { REGION_LIST, type Market, type RegionInfo } from "./regions";
import { SETS, type MtgSet } from "./sets";
import { storesInMarket } from "./stores";

export interface ComparePageSet {
  set: MtgSet;
  products: number;
  inStock: number;
}

export interface ComparePageMarket {
  region: RegionInfo;
  products: number;
  inStock: number;
  stores: number;
}

export interface ComparePageData {
  overview: RegionOverview;
  storeCount: number;
  /** Today's open products, most-viewed-and-clicked first (demand-ranked). */
  popular: ProductCardData[];
  /** Today's deals (isDeal: 10%+ under the median of 3+ stores), biggest saving first. */
  deals: ProductCardData[];
  /** The dearest open products in the market today. */
  mostValuable: ProductCardData[];
  /** Sets with products listed here, most in stock first. */
  sets: ComparePageSet[];
  /** Every region, for the by-market section. */
  markets: ComparePageMarket[];
}

const dedupe = (cards: readonly ProductCardData[]): ProductCardData[] => {
  const seen = new Set<string>();
  return cards.filter((p) => !seen.has(p.slug) && !!seen.add(p.slug));
};

/** Sets with products listed, most in stock first. Pure: tests/compare-magic-sealed-page.test.ts. */
export function compareSets(setCounts: Map<string, SetCount>): ComparePageSet[] {
  return SETS.map((set) => ({ set, ...(setCounts.get(set.code) ?? { products: 0, inStock: 0 }) }))
    .filter((s): s is ComparePageSet & SetCount => s.products > 0)
    .sort((a, b) => b.inStock - a.inStock || b.products - a.products || a.set.name.localeCompare(b.set.name))
    .slice(0, 12);
}

/** The landing page's data, in one parallel read of the loaders the home page already makes. */
export async function loadComparePage(market: Market): Promise<ComparePageData> {
  const [rails, overview, deals, setCounts, overviews] = await Promise.all([
    homeRails(market),
    regionOverview(market),
    dealsInMarket(market, { take: 12 }),
    setCountsGrouped(market),
    allRegionOverviews(),
  ]);
  const pool = dedupe([...rails.boxes, ...rails.etbs, ...rails.packs, ...rails.decks, ...rails.secretLairs]);
  const popular = rankCards(pool).slice(0, 12);
  const mostValuable = priciestFirst(
    pool.filter((p) => cardOpen(p) && p.lowestPriceCents != null),
    market,
    (p) => p.lowestPriceCents,
  ).slice(0, 8);
  const markets: ComparePageMarket[] = REGION_LIST.map((region) => ({
    region,
    products: overviews[region.market]?.products ?? 0,
    inStock: overviews[region.market]?.inStock ?? 0,
    stores: storesInMarket(region.market).length,
  }));
  return { overview, storeCount: storesInMarket(market).length, popular, deals, mostValuable, sets: compareSets(setCounts), markets };
}
