// The home pages' guides shelf (owner, 2026-12-20: guides are "our biggest lever to get visitors … I see a lot of sites putting it on
// the homepage … very easily accessible"): which guides it shows. Pinned analysis first (none yet), then the newest guides whose copy
// in the region is indexable, four in all.
import { guideCopyIndexable, guidesFor, type Guide } from "./index";
import type { Region } from "@/lib/regions";

/** Pinned to the front of the shelf while it is the flagship read. */
export const HOME_PINNED: readonly string[] = [];

export function homeGuides(region: Region, n = 4): Guide[] {
  const list = guidesFor(region);
  const at = new Map(list.map((g, i) => [g.slug, i]));
  const pinned = HOME_PINNED.map((s) => list.find((g) => g.slug === s)).filter((g): g is Guide => !!g);
  const rest = list
    .filter((g) => !HOME_PINNED.includes(g.slug) && guideCopyIndexable(g, region))
    .sort((a, b) => b.published.localeCompare(a.published) || at.get(b.slug)! - at.get(a.slug)!);
  return [...pinned, ...rest].slice(0, n);
}
