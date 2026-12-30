// The first line of the pages that cover everything: both home pages and All sealed. They are the pages ChatGPT opens most (22 December
// 2026: 102 times a day on "/" alone), and an assistant's index keeps about 200 characters from the heading on, where these pages said
// how many stores we read and never a price or a day. Now they open with the box most shoppers in the region want
// (lib/home-rank.ts) at the lowest price a store has it for (no store is named: owner, 2026-12-30).
import { wantedAnswer, type Part } from "./answer-lines";
import { productPage, wantedOfType, type ProductCardData } from "./data";
import { cheapestStoreOffer } from "./preorder-copy";
import type { RegionInfo } from "./regions";

/** How many of the most wanted boxes to try: the first may be on TCGplayer only, which is no store. */
const TRIES = 3;

/** The line's pieces, or none when no store in the region has a booster box. `boxes`: the page's own ranked boxes, when it has them. */
export async function homeLine(r: Pick<RegionInfo, "market" | "inName" | "adjective">, boxes?: readonly ProductCardData[]): Promise<Part[]> {
  const wanted = (boxes ?? (await wantedOfType(r.market, "Play Booster Box"))).filter((p) => p.inStockStores > 0).slice(0, TRIES);
  for (const p of wanted) {
    const best = cheapestStoreOffer((await productPage(p.slug, r.market))?.offers ?? []);
    if (best) return wantedAnswer(r, { name: p.name, cents: best.priceCents, seen: best.lastSeen });
  }
  return [];
}
