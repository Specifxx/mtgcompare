// Real product photos for the plan page's header: the most-stocked product of up to four different sets, from the prepared Gold
// file. Server-only (fs).
import { readGold } from "./gold-file";
import { X_DEFAULT_REGION, REGIONS } from "./regions";

export function planPhotos(market: string = REGIONS[X_DEFAULT_REGION].market, max = 4): { src: string; name: string }[] {
  const sets = new Set<string>();
  const out: { src: string; name: string }[] = [];
  for (const r of [...(readGold(market)?.rows ?? [])].filter((r) => r.img).sort((a, b) => b.stores - a.stores || b.now - a.now)) {
    if (sets.has(r.set ?? r.name)) continue;
    sets.add(r.set ?? r.name);
    out.push({ src: r.img as string, name: r.name });
    if (out.length >= max) break;
  }
  return out;
}
