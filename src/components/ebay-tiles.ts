"use client";
// eBay's half of an ad: the sealed listings our daily import already holds for the visitor's region (useListings: no eBay call), and the same
// products as plain tagged searches, no price, where it holds too few. Shared by the home ads, the side rails and the strip under a
// page's title, so one page view asks once.
import { ebaySearchUrl, type Placement } from "@/lib/affiliate";
import type { TcgplayerTile } from "@/lib/data";
import { formatPrice } from "@/lib/ebay-context";
import { thumb } from "@/lib/images";
import type { Region } from "@/lib/regions";
import { useListings } from "./EbayStrip";
import type { AdTile } from "./HomeAdsKit";

export const ebaySearchTile = (t: TcgplayerTile, region: Region, p: Placement): AdTile => ({ key: `s${t.slug}`, href: ebaySearchUrl(t.name, region, p), img: thumb(t.imageUrl, 400) ?? t.imageUrl, name: t.name, price: null });

/** The site's sealed eBay listings for this region, as tiles, and the same products as searches. */
export function useEbayTiles(region: Region, placement: Placement, tiles: readonly TcgplayerTile[]) {
  const { ref, state } = useListings({ region, context: "sealed", placement, min: 1, eager: true });
  const live: AdTile[] = state.status === "ready" ? state.a.items.map((i) => ({ key: `e${i.id}`, href: i.href, img: i.imageUrl, name: i.title, price: region === "us" ? formatPrice(i.price).replace(/^US\$/, "$") : formatPrice(i.price) })) : [];
  const sealed = tiles.filter((t) => t.kind !== "single");
  return { ref, waiting: state.status === "idle", live, search: sealed.map((t) => ebaySearchTile(t, region, placement)) };
}

/** Boxes, bundles and packs before cases: nobody is met by a US$1,000 case first, and a cut-off name would hide that it is one. */
export const casesLast = <T,>(rows: readonly T[], name: (row: T) => string): T[] => {
  const isCase = (row: T) => /\bcase\b/i.test(name(row));
  return [...rows.filter((row) => !isCase(row)), ...rows.filter(isCase)];
};

/** One of each in turn, `a` first; when one runs out the other goes on. Pure. */
export function takeTurns<A, B>(a: readonly A[], b: readonly B[]): (A | B)[] {
  const out: (A | B)[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]);
    if (i < b.length) out.push(b[i]);
  }
  return out;
}
