// Product addresses that are no longer a page of their own. The exporter writes data/public/culled.json, old slug → where it goes:
//   "decks"             a product the low-traction cull leaves out (lib/focus.ts, owner 2026-11-07): its type page in the same region
//                       ("" for a type without one: the region's home). It gets its page back at the same URL when it qualifies again.
//   "p:<slug>[:<id>]"   a page that joined another product's (lib/focus.ts mergedPages): that product's page, for good. The id is the
//                       product's own from before, which price alerts set on the old page still carry (lib/alert-feed.ts).
// Read with the prices, from the newest snapshot (public-data/format.ts publicDataDir), so an address moves when its page ends and
// not at the next release.
import fs from "node:fs";
import path from "node:path";
import { publicDataDir } from "./public-data/format";

const NONE: Record<string, string> = {};
let held: { dir: string; map: Record<string, string> } | null = null;

export function readCulled(dir = publicDataDir()): Record<string, string> {
  if (held?.dir === dir) return held.map;
  let map = NONE;
  try {
    map = JSON.parse(fs.readFileSync(path.join(dir, "culled.json"), "utf8")) as Record<string, string>;
  } catch {
    /* no snapshot with one */
  }
  held = { dir, map };
  return map;
}

const entry = (slug: string): string | null => {
  const m = readCulled();
  return Object.prototype.hasOwnProperty.call(m, slug) ? m[slug] : null;
};

/** Where a culled product's URL goes in this region, or null when the slug was never culled. */
export function culledTarget(slug: string, region: string): string | null {
  const v = entry(slug);
  if (v === null || v.startsWith("p:")) return null;
  return v ? `/${region}/type/${v}` : `/${region}`;
}

/** The product whose page this address joined, or null. The caller checks that it is listed in the region. */
export function mergedTarget(slug: string): string | null {
  const v = entry(slug);
  return v?.startsWith("p:") ? v.split(":")[1] || null : null;
}

/** Old product id → the id of the product whose page it joined, while that one is in `products`. */
export function movedIds(products: Iterable<{ id: string; slug: string }>, dir = publicDataDir()): Record<string, string> {
  const idOf = new Map([...products].map((p) => [p.slug, p.id]));
  const out: Record<string, string> = {};
  for (const v of Object.values(readCulled(dir))) {
    if (!v.startsWith("p:")) continue;
    const [, slug, old] = v.split(":");
    const id = idOf.get(slug);
    if (old && id) out[old] = id;
  }
  return out;
}
