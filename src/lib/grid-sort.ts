// Sort and filter on every listing (owner, 2026-11-23 UX review, P0 3 and 4). Each product card carries its facts as data
// attributes (ProductCard: data-gp price, data-gk per pack, data-gu % under the median, data-gn release date, data-gs set,
// data-ge era, data-gl language); GridControls reorders and hides the cards in the browser. The server HTML keeps one order, so
// crawlers and the first paint see one continuous list: cheapest first on a type page, the page's own order elsewhere (`ownSort`).
// Pure, for the tests.
import { money } from "./format";

export type GridSort = "listed" | "price" | "price-desc" | "pack" | "under" | "new";
export const GRID_SORTS: { key: GridSort; label: string }[] = [
  { key: "price", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "pack", label: "Price per pack" },
  { key: "under", label: "% under median" },
  { key: "new", label: "Newest set" },
];

/** The first choice of a list whose own order is not cheapest first: /deals puts the biggest saving first, a set its boxes. */
export const listedSort = (surface: string): { key: GridSort; label: string } => ({ key: "listed", label: surface === "deals" ? "Biggest saving" : "Recommended" });

/**
 * The sort a list arrives in: "price" only when it really is cheapest first, with what has no price last. Until 23 December 2026
 * the bar read "Price: low to high" over every list, and picking that on a set page did nothing.
 */
export function ownSort(prices: readonly (number | null)[]): GridSort {
  const at = (i: number) => prices[i] ?? Infinity;
  return prices.some((p) => p != null) && prices.every((_, i) => i === 0 || at(i) >= at(i - 1)) ? "price" : "listed";
}

/** The floors a Premium member can set on "% under the median" (components/premium/PremiumChips.tsx). */
export const FLOORS = [10, 20] as const;
export const isFloor = (n: unknown): n is number => FLOORS.some((f) => f === n);

export interface GridItem {
  i: number; // the server order
  price: number | null;
  pack: number | null;
  under: number | null; // percent under the median, positive = cheaper
  date: string | null;
  set: string;
  era: string;
  lang: string;
}

export interface GridFilter {
  set?: string;
  era?: string;
  lang?: string;
  /** [min, max) in cents; max null = no top. */
  band?: PriceBand | null;
}

export function gridKeep(it: GridItem, f: GridFilter): boolean {
  if (f.set && it.set !== f.set) return false;
  if (f.era && it.era !== f.era) return false;
  if (f.lang && it.lang !== f.lang) return false;
  return !f.band || inBand(it.price, f.band);
}

/** Items with no value for the chosen sort go last, in server order. */
export function gridOrder(items: readonly GridItem[], sort: GridSort): GridItem[] {
  const val = (it: GridItem): number | null => {
    switch (sort) {
      case "listed":
        return null;
      case "price":
        return it.price;
      case "price-desc":
        return it.price == null ? null : -it.price;
      case "pack":
        return it.pack;
      case "under":
        return it.under == null || it.under <= 0 ? null : -it.under;
      case "new":
        return it.date ? -Date.parse(it.date) : null;
    }
  };
  return [...items].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va == null && vb == null) return a.i - b.i;
    if (va == null) return 1;
    if (vb == null) return -1;
    return va - vb || a.i - b.i;
  });
}

/** Price bands in the market's own currency (cents): under 50, 50-100, 100-250, 250-500, 500 and up. */
export type PriceBand = [number, number | null];
export const PRICE_BANDS: PriceBand[] = [
  [0, 5000],
  [5000, 10000],
  [10000, 25000],
  [25000, 50000],
  [50000, null],
];

export const inBand = (cents: number | null, [lo, hi]: PriceBand): boolean => cents != null && cents >= lo && (hi == null || cents < hi);

/** A band in the browse page's address (?price=50-100, ?price=500-up). */
export const bandKey = ([lo, hi]: PriceBand): string => `${lo / 100}-${hi == null ? "up" : hi / 100}`;

export function bandLabel([lo, hi]: PriceBand, market: string): string {
  const round = (cents: number) => money(cents, market).replace(/[.,]00(?!\d)/, ""); // "$50 to $100", not "$50.00 to $100"
  return lo === 0 ? `Under ${round(hi!)}` : hi == null ? `${round(lo)} and up` : `${round(lo)} to ${round(hi)}`;
}
