// The reads behind /<region>/market's tally and set table (lib/market-board.ts has the rules), shared with the thin-page rule
// (lib/section-thin.ts) so the page's robots tag and the sitemap agree.
import { calendarProducts } from "./data";
import { setCountsGrouped, type SetCount } from "./hub-data";
import { weekChange, weekTally, type WeekChange } from "./market-board";
import { ensureLiveData } from "./public-data/live";
import type { Market } from "./regions";
import { SET_BY_CODE, type MtgSet } from "./sets";
import { priceMovesData } from "./stock-data";
import { readStoreHistory } from "./store-history";

export const BOARD_TYPES = ["Play Booster Box", "Collector Booster Box", "Bundle"] as const;

export interface SetRow {
  set: MtgSet;
  /** One per BOARD_TYPES; null where no shop has it in stock. */
  cells: ({ slug: string; image: string | null; week: WeekChange } | null)[];
  count: SetCount | undefined;
}

export async function marketSets(market: Market) {
  await ensureLiveData();
  const [moves, counts] = await Promise.all([priceMovesData(market), setCountsGrouped(market)]);
  const cal = await calendarProducts(market, moves.sets);
  const h = readStoreHistory();
  const rows: SetRow[] = moves.sets.flatMap((code) => {
    const set = SET_BY_CODE.get(code);
    if (!set) return [];
    const cells = BOARD_TYPES.map((type) => {
      const p = cal.get(code)?.find((x) => x.productType === type);
      const week = p ? weekChange(h, market, p.slug) : null;
      return p && week ? { slug: p.slug, image: p.imageUrl, week } : null;
    });
    return cells.some(Boolean) ? [{ set, cells, count: counts.get(code) }] : [];
  });
  return { moves, tally: weekTally(h, market), rows };
}
