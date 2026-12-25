// Today's price against the Black Friday weekend's, from our own daily price history: what the Boxing Day guide answers with. The
// weekend is Friday 27 to Monday 30 November 2026. Only products three or more stores had then and have now, so one odd listing never
// speaks for a product, and a gap of 40% or more either way is left out: it is more often a changed listing than a price.
// Pure (tests/black-friday-check.test.ts).
import { dayOf, type PriceHistory } from "./price-history";

export const BF_WEEKEND = [dayOf("2026-11-27"), dayOf("2026-11-30")] as const;
const MIN_STORES = 3;
const MAX_GAP = 0.4;

export interface BfRow {
  slug: string;
  /** The cheapest in-stock price of the weekend, and the last one recorded, in the market's own cents. */
  then: number;
  now: number;
  stores: number;
}

export interface BfCheck {
  rows: BfRow[];
  /** Of the rows: how many cost the same or less than on the weekend, less, and more. */
  same: number;
  lower: number;
  higher: number;
  /** The last day of the history. */
  through: number;
}

export function blackFridayCheck(h: PriceHistory | null, market: string): BfCheck | null {
  if (!h || h.through <= BF_WEEKEND[1]) return null;
  const rows: BfRow[] = [];
  for (const [slug, pts] of Object.entries(h.series[market] ?? {})) {
    const last = pts[pts.length - 1];
    if (!last || last[1] == null || last[2] < MIN_STORES) continue;
    let then: number | null = null;
    let seen = 0;
    pts.forEach(([day, cents, stores], i) => {
      const until = i + 1 < pts.length ? pts[i + 1][0] - 1 : h.through;
      if (cents == null || until < BF_WEEKEND[0] || day > BF_WEEKEND[1]) return;
      then = then == null ? cents : Math.min(then, cents);
      seen = Math.max(seen, stores);
    });
    if (then == null || seen < MIN_STORES || Math.abs(last[1] / then - 1) >= MAX_GAP) continue;
    rows.push({ slug, then, now: last[1], stores: last[2] });
  }
  if (!rows.length) return null;
  rows.sort((a, b) => b.stores - a.stores || a.slug.localeCompare(b.slug));
  const lower = rows.filter((x) => x.now < x.then).length;
  const higher = rows.filter((x) => x.now > x.then).length;
  return { rows, lower, higher, same: rows.length - higher, through: h.through };
}
