// Which product pages Google is asked to index, and which the sitemap lists. Ported from DexCompare (2026-10-28), whose Search Console
// on 2026-10-25 showed 5,332 URLs "Crawled - currently not indexed" and 194 indexed from a sitemap that listed every comparable product.
// Pure: tests/index-tiers.test.ts.
//
// THREE TIERS, from the import's ProductStat row for the product in one market:
//   • strong: something to compare here. In stock at two or more stores; or in stock at one that three or more list; or a headline
//     product (a play, collector, draft or set booster box, a bundle, a Commander deck) that three or more stores list, in stock or not: people search for those
//     even when they are sold out. In the sitemap, indexable.
//   • thin: fewer than two listings to compare (one store, or only the marketplace, or one store and nothing else). Noindex and out
//     of the sitemap: the page is one row of a store's shelf inside the site's template, which is what Google declined to index.
//     It stays reachable (links, the region chips) for a visitor who wants it.
//   • middle: everything else (sold out at the two or more stores that list it; in stock at one of two). Indexable but out of the
//     sitemap for now: Google finds them through the set, type and store pages. Promote them by loosening `productTier` once the
//     strong pages are indexed; the sitemap and the page's robots tag both follow this one function, so they cannot disagree.
//
// A listing is a store that lists the product (listedStores, which never counts TCGplayer) or an open marketplace offer
// (marketplaceOpen: TCGplayer in the US). Nothing here is a guess: every number is a count the import wrote.

// No imports on purpose: the daily IndexNow job reads this file through lib/indexnow.ts and installs no packages
// (tests/no-install-jobs.test.ts).

export type IndexTier = "strong" | "middle" | "thin";

/** The product types searched for by name even when sold out: the headline formats, also the only ones the price moves list (lib/stock.ts). */
export const HEADLINE_TYPES: readonly string[] = ["Play Booster Box", "Collector Booster Box", "Draft Booster Box", "Set Booster Box", "Bundle", "Commander Deck"];

export interface TierStat {
  inStockStores: number;
  listedStores: number;
  marketplaceOpen: boolean;
}

/** Listings a visitor can compare: the stores that list it, plus an open marketplace offer. */
export const listings = (s: TierStat): number => s.listedStores + (s.marketplaceOpen ? 1 : 0);

// 2026-11-07 (the owner's Search Console and Bing audit: thousands of region pages "Crawled" or "Discovered – currently not
// indexed"): a region page needs three listings to be indexed (one or two stores is a shelf, not a comparison, and the same
// product exists in seven regions), and the sitemap lists only the core of the strong tier: three or more stores with it in
// stock, or a headline product five or more stores list. Every page stays live and linked; hreflang already advertises only
// the regions where the page is indexable (regionAlternates). DECISIONS.md, 2026-11-07.

/** A region page with fewer listings than this is thin: noindex, out of the sitemap and out of hreflang. */
export const MIN_INDEX_LISTINGS = 3;
/** In stock at this many stores: strong (in the sitemap). */
export const STRONG_IN_STOCK = 3;
/** A headline product this many stores list, in stock or not: strong. */
export const STRONG_HEADLINE_LISTED = 5;

export function productTier(s: TierStat, productType: string): IndexTier {
  if (listings(s) < MIN_INDEX_LISTINGS) return "thin";
  if (s.inStockStores >= STRONG_IN_STOCK) return "strong";
  if (HEADLINE_TYPES.includes(productType) && s.listedStores >= STRONG_HEADLINE_LISTED) return "strong";
  return "middle";
}

/**
 * The regions whose product, guide and tool pages Google is asked to index (owner, 2026-11-08, after the Search Console audit:
 * a new site with no outside links offering seven near-identical regional copies of every product and guide gets cautious
 * treatment). NZ, SG and EU keep every page for visitors, but their product, guide and tool pages are `noindex`, out of the
 * sitemap and out of every hreflang set. Their home, sealed, set and type hubs stay indexable. Add a region back once the core
 * is indexed (recheck ~2026-11-25).
 */
export const INDEXED_DETAIL_REGIONS: readonly string[] = ["us", "au", "uk", "ca"];
export const detailIndexed = (region: string): boolean => INDEXED_DETAIL_REGIONS.includes(region);

/**
 * Regional copies of the release calendar (/<region>/releases) kept live for visitors but noindex, out of the sitemap and out of
 * hreflang (Job D, the page scorecard of 2026-11-23: 28 days of Search Console to 20 Nov). The UK copy ranked at position 58 and the
 * NZ copy at 51, with no clicks and no visits: near-identical copies of one calendar split the signal the US copy can rank on. The
 * US copy is never on this list (US-first). Take a region off once its copy has outside links or the US copy ranks on page 1.
 */
export const RELEASES_NOINDEX_IN: readonly string[] = ["uk", "nz"];
export const releasesIndexed = (region: string): boolean => !RELEASES_NOINDEX_IN.includes(region);

/**
 * Regional copies of the sets index (/<region>/sets) kept live but noindex, out of the sitemap and hreflang (Job D, the page
 * scorecard of 2026-12-14: /nz/sets, 268 impressions at position 47, no clicks). The US copy is never on this list (US-first).
 */
export const SETS_INDEX_NOINDEX_IN: readonly string[] = ["nz"];
export const setsIndexIndexed = (region: string): boolean => !SETS_INDEX_NOINDEX_IN.includes(region);

/**
 * Regional copies of a product-type page (/<region>/type/<slug>) kept live for visitors but noindex, out of the sitemap and out of
 * hreflang (Job D, the MTG page scorecard of 2026-11-30: each copy ranked past page 3, or on page 3-4, with no clicks and almost no
 * visits, while the US copy of the same type is the one that can rank). The US copy of a type is never on this list (US-first).
 */
export const TYPE_NOINDEX_IN: Readonly<Record<string, readonly string[]>> = {
  "play-booster-boxes": ["uk"],
  "starter-kits": ["nz"],
  "commander-deck-sets": ["ca"],
  "draft-booster-packs": ["ca"],
  collections: ["ca"],
};
export const typeCopyIndexable = (typeSlug: string, region: string): boolean => !(TYPE_NOINDEX_IN[typeSlug] ?? []).includes(region);

/** Noindex: no stats row in this market, or a thin one. */
export const productNoindex = (s: TierStat | null | undefined, productType: string): boolean => !s || productTier(s, productType) === "thin";

/** In the sitemap: strong only. */
export const productInSitemap = (s: TierStat, productType: string): boolean => productTier(s, productType) === "strong";

/**
 * Set and type pages: in the sitemap from MIN_HUB_PRODUCTS comparable products in the market (a set with one or two products here is a
 * thin page that mostly repeats those products' own). Fewer, but some: indexable, out of the sitemap. None at all: no page (its URL
 * goes to the region's list of sets or sealed products, 2026-12-22; a 404 before that, and first an empty 200).
 */
export const MIN_HUB_PRODUCTS = 3;
