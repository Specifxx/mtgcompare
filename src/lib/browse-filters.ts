// What the browse page (/<region>/sealed) narrows by beside the words, the type, the set and the price: the kind of set and, for Premium
// members, a floor on "% under the median"; and a member's saved views. Each covers every product of the region, never only the 48 on
// the page (23 December 2026). Pure: components/BrowseGrid.tsx draws them and keeps the page's address.
import { cardOpen } from "./compact";
import type { ProductCardData } from "./data";
import { medianSaving, pctOf } from "./format";
import { isFloor } from "./grid-sort";
import { SERIES_ORDER, SET_BY_CODE } from "./sets";

/** A kind of set in the page's address: "Masters & Horizons" is ?series=masters-horizons. */
export const seriesKey = (series: string): string => series.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const seriesOf = (p: Pick<ProductCardData, "setCode">): string => {
  const series = p.setCode ? SET_BY_CODE.get(p.setCode)?.series : undefined;
  return series ? seriesKey(series) : "";
};

/** The kinds of set these products come from, in the sets page's order, each { key, label }. */
export function seriesIn(products: readonly Pick<ProductCardData, "setCode">[]): { key: string; label: string }[] {
  const there = new Set(products.map(seriesOf));
  return SERIES_ORDER.map((label) => ({ key: seriesKey(label), label })).filter((s) => there.has(s.key));
}

export const isSeries = (key: string | null): key is string => !!key && SERIES_ORDER.some((s) => seriesKey(s) === key);

/** How far a price is under the median of the stores that have it, in whole percent: the badge on the card. Null when it is not under. */
export function pctUnder(p: ProductCardData): number | null {
  if (!cardOpen(p) || p.lowestPriceCents == null || !medianSaving(p.lowestPriceCents, p.medianOpenCents, p.inStockStores)) return null;
  const pct = pctOf(p.lowestPriceCents, p.medianOpenCents);
  return pct != null && pct < 0 ? -pct : null;
}

// ─── Saved views ───────────────────────────────────────────────────────────────
// A member's view is the page's own query string and the floor, kept as JSON in lib/feature-lock.ts SavedView.hash. Until 23 December 2026
// it was the second bar's { s, f, u }, of which the kind of set and the floor still mean something here.

export const saveView = (query: string, floor: number): string => JSON.stringify({ q: query, u: floor });

export function openView(hash: string): { query: string; floor: number } | null {
  try {
    const v = JSON.parse(hash) as { q?: unknown; f?: { era?: unknown }; u?: unknown } | null;
    if (!v || typeof v !== "object") return null;
    const query = typeof v.q === "string" ? v.q : typeof v.f?.era === "string" ? `series=${seriesKey(v.f.era)}` : "";
    return { query, floor: isFloor(v.u) ? v.u : 0 };
  } catch {
    return null;
  }
}
