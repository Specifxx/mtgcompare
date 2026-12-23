// What comes next at the end of a guide (kit.tsx MoreGuides, 2026-12-23): six guides near to it. One about a set goes with the sets released
// closest to its own; one about Magic in general goes with the others like it, those about the same products first.
import { SETS, type MtgSet } from "@/lib/sets";
import type { Region } from "@/lib/regions";
import { latestGuides, type Guide } from "./index";

/** The set a "which product to buy" or "sealed prices" guide is about, read from its address; null for a guide about Magic in general. */
export function guideSet(slug: string): MtgSet | null {
  const words = /^(.+)-mtg-(?:which-product-to-buy|sealed-prices)$/.exec(slug)?.[1].split("-");
  return (words && SETS.find((s) => words.every((w) => s.slug.split("-").includes(w)))) ?? null;
}

const overlap = (a: readonly string[] = [], b: readonly string[] = []): number => {
  const both = a.filter((x) => b.includes(x)).length;
  return both ? both / new Set([...a, ...b]).size : 0;
};

export function nearGuides(guide: Guide, region: Region, n = 6): Guide[] {
  const own = guideSet(guide.slug);
  /** Days between two sets for a set's guide, how little two general guides share for the rest: the lowest is the nearest. */
  const far = (g: Guide): number => {
    const set = guideSet(g.slug);
    if (own && set) return Math.abs(Date.parse(own.releaseDate) - Date.parse(set.releaseDate)) / 86_400_000;
    return own || set ? Infinity : -overlap(guide.topic.types, g.topic.types);
  };
  return latestGuides(region)
    .filter((g) => g.slug !== guide.slug && !g.dated)
    .map((g, i) => ({ g, i, far: far(g) }))
    .sort((a, b) => (a.far === b.far ? a.i - b.i : a.far - b.far))
    .slice(0, n)
    .map((x) => x.g);
}
