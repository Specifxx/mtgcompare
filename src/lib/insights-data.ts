// The loader behind /<region>/insights (Market Insights, 2026-12-17): the store-only history (lib/store-history.ts), today's signals,
// their walk-forward back-test, the market index and the scored call log (lib/insights.ts), joined to product cards by small capped
// reads (data.ts cardsBySlugs: 48 at most a call, one call per signal kind).
import fs from "node:fs";
import path from "node:path";
import { cardsBySlugs, type ProductCardData } from "./data";
import { backtest, CALLS_FILE, isCallLog, marketIndex, scoreCalls, signalsAt, SIGNAL_KINDS, type Backtest, type CallLog, type Signal, type SignalKind, type Tally } from "./insights";
import { publicDataDir } from "./public-data/format";
import type { Market } from "./regions";
import { readStoreHistory } from "./store-history";

export const LIST_MAX = 24;

export interface InsightItem {
  card: ProductCardData;
  signal: Signal;
}

export interface InsightsData {
  /** Days of store-only snapshots, and the last one (UTC days since 1970). */
  days: number;
  through: number | null;
  lists: Record<SignalKind, InsightItem[]>;
  counts: Record<SignalKind, number>;
  test: Backtest;
  index: { day: number; pct: number; n: number }[];
  calls: { open: number; by: Record<SignalKind, Tally> };
}

function readCalls(): CallLog | null {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(publicDataDir(), CALLS_FILE), "utf8")) as unknown;
    return isCallLog(j) ? j : null;
  } catch {
    return null;
  }
}

export async function insightsData(market: Market): Promise<InsightsData> {
  const h = readStoreHistory();
  const sigs = signalsAt(h, market);
  const lists = {} as Record<SignalKind, InsightItem[]>;
  const counts = {} as Record<SignalKind, number>;
  for (const k of SIGNAL_KINDS) {
    const of = sigs.filter((s) => s.kind === k);
    counts[k] = of.length;
    const top = of.slice(0, LIST_MAX);
    const cards = new Map((await cardsBySlugs(market, top.map((s) => s.slug))).map((c) => [c.slug, c]));
    // Today's card must still be in stock at a store (the file and ProductStat come from the same export; this guards a mismatch).
    lists[k] = top.flatMap((signal) => {
      const card = cards.get(signal.slug);
      return card && card.inStockStores > 0 ? [{ card, signal }] : [];
    });
  }
  const index = marketIndex(h, market);
  return {
    days: h ? h.through - h.since + 1 : 0,
    through: h?.through ?? null,
    lists,
    counts,
    test: backtest(h, market),
    index,
    calls: scoreCalls(readCalls(), h, market),
  };
}
