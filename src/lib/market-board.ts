// /<region>/market (owner, 2027-01-02): the state of the sealed market in one page, from the shops' own in-stock prices only
// (lib/store-history.ts: never TCGplayer, eBay or Amazon) and never further back than the free week. Pure; the page reads.
import { dailySeries, type PriceHistory } from "./price-history";

export const BOARD_DAYS = 7;
/** A move smaller than this is the same price. */
export const LEVEL_PCT = 1;
/** Shops with stock on both days for a product to count in the week's tally: one shop's price is not a market's. */
export const TALLY_STORES = 2;

export interface WeekChange {
  cents: number;
  stores: number;
  /** Whole percent against BOARD_DAYS ago, or null where no shop had it then. */
  pct: number | null;
}

/** A product's lowest shop price on the last day read, the shops that have it, and its change over the week. */
export function weekChange(h: PriceHistory | null, market: string, slug: string): WeekChange | null {
  if (!h) return null;
  const s = dailySeries(h, market, slug, BOARD_DAYS + 1);
  const now = s[s.length - 1];
  if (!now || now.cents == null || now.stores < 1) return null;
  const then = s.find((d) => d.day === h.through - BOARD_DAYS);
  return { cents: now.cents, stores: now.stores, pct: then?.cents ? Math.round((100 * (now.cents - then.cents)) / then.cents) : null };
}

export interface WeekTally {
  compared: number;
  cheaper: number;
  dearer: number;
  level: number;
}

/** Every product TALLY_STORES shops had both today and a week ago: how many cost less, more and the same. Null without a week of history. */
export function weekTally(h: PriceHistory | null, market: string): WeekTally | null {
  if (!h || h.through - h.since < BOARD_DAYS) return null;
  const t: WeekTally = { compared: 0, cheaper: 0, dearer: 0, level: 0 };
  for (const slug of Object.keys(h.series[market] ?? {})) {
    const s = dailySeries(h, market, slug, BOARD_DAYS + 1);
    const now = s[s.length - 1];
    const then = s.find((d) => d.day === h.through - BOARD_DAYS);
    if (!now?.cents || !then?.cents || now.stores < TALLY_STORES || then.stores < TALLY_STORES) continue;
    const pct = (100 * (now.cents - then.cents)) / then.cents;
    t.compared++;
    if (pct <= -LEVEL_PCT) t.cheaper++;
    else if (pct >= LEVEL_PCT) t.dearer++;
    else t.level++;
  }
  return t.compared ? t : null;
}
