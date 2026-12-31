// "Buying several? The case" (2026-12-17, eBay/TCGplayer earnings review): a play or collector booster box or bundle page
// links to the SAME set's case page when that case is buyable in the region. A case holds 6 boxes (or 6 bundles), so one order through its
// paid rows (eBay, TCGplayer) earns what 6 box orders do; our case pages already exist but no box page pointed to them.
// Pure: it picks from the same-set read the page already makes (relatedWithFormats), no new read.

import { BIG_TICKET_CENTS, CASE_AD_MAX_CENTS } from "./case-first";

/** The unit product type → its case type (the labels in products.json). */
export const CASE_OF: Readonly<Record<string, string>> = {
  "Play Booster Box": "Play Booster Box Case",
  "Collector Booster Box": "Collector Booster Box Case",
  "Bundle": "Bundle Case",
};

export interface CaseCandidate {
  slug: string;
  name: string;
  productType: string;
  setCode: string | null;
  lowestPriceCents: number | null;
  inStockStores: number;
  marketplaceOpen: boolean;
}

/** The same set's case for this product, when the product is a unit type and the case is buyable here (a store or TCGplayer has it). */
export function caseFor<T extends CaseCandidate>(self: Pick<CaseCandidate, "slug" | "productType" | "setCode">, related: readonly T[]): T | null {
  const caseType = CASE_OF[self.productType];
  if (!caseType || !self.setCode) return null;
  const hits = related.filter(
    (c) =>
      c.slug !== self.slug &&
      c.productType === caseType &&
      c.setCode === self.setCode &&
      c.lowestPriceCents != null &&
      c.lowestPriceCents > 0 &&
      (c.inStockStores > 0 || c.marketplaceOpen),
  );
  if (!hits.length) return null;
  return hits.reduce((a, b) => (b.lowestPriceCents! < a.lowestPriceCents! ? b : a));
}

/**
 * The cases a cases page or a set page opens with (owner, 2026-12-31: "a big push for big ticket items worth $600+ like cases"): only ones
 * buyable here, those at the big-ticket price first, then what the most stores have. A case past CASE_AD_MAX_CENTS is left to the list.
 */
export function pickCases<T extends CaseCandidate>(cards: readonly T[], limit: number): T[] {
  const big = (c: T) => Number((c.lowestPriceCents ?? 0) >= BIG_TICKET_CENTS);
  return cards
    .filter((c) => / Case$/.test(c.productType) && c.lowestPriceCents != null && c.lowestPriceCents > 0 && c.lowestPriceCents <= CASE_AD_MAX_CENTS && (c.inStockStores > 0 || c.marketplaceOpen))
    .sort((a, b) => big(b) - big(a) || b.inStockStores - a.inStockStores || a.slug.localeCompare(b.slug))
    .slice(0, limit);
}
