// The landing page's answers for one region, in the browser: the product grid (components/HomeRegionGrid.tsx) and the line under the
// headline (components/home/HomeLine.tsx) move to the visitor's region together, on one request of the CDN-cached /api/picks/<region>.
import type { Part } from "./answer-lines";
import type { Pick } from "./picks";
import type { Region } from "./regions";

export interface RegionPicks {
  picks: Pick[];
  /** The line under the headline (lib/home-line.ts); empty when the region has no booster box in stock, or the answer is an older one. */
  line: Part[];
}

const cache = new Map<Region, Promise<RegionPicks>>();

export function picksFor(region: Region): Promise<RegionPicks> {
  let p = cache.get(region);
  if (!p) {
    p = fetch(`/api/picks/${region}`)
      .then((r) => (r.ok ? (r.json() as Promise<Partial<RegionPicks>>) : {}))
      .catch(() => ({}))
      .then((j: Partial<RegionPicks>) => ({ picks: Array.isArray(j.picks) ? j.picks : [], line: Array.isArray(j.line) ? j.line : [] }));
    cache.set(region, p);
  }
  return p;
}
