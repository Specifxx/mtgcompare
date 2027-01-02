// The collection board (owner, 2027-01-02: "improve the collection to be similar to how RiftCompare does it"): since you bought, what moved
// this week, and the order of the picture grid. Pure. The same file on every card site with a browser collection (lib/vault.ts): port by hand.
import { itemKey, pctChange, type PriceFile, type ValuedItem } from "./vault";

export interface BoardItem extends ValuedItem {
  /** the price a week ago on the same basis as today's, or null when we have no such figure */
  weekCents: number | null;
}

/** More than three times up or down in a week is a wrongly filed listing, not a move: it is left out. */
const MAX_RATIO = 3;

/** Each item with its price a week ago, where /collection-prices.json (or `extra`, by item id) has one. */
export function withWeek(items: readonly ValuedItem[], file: PriceFile | null, extra: Record<string, number> = {}): BoardItem[] {
  const by = new Map((file?.products ?? []).map((p) => [p.id, p.prices ?? {}]));
  return items.map((i) => {
    const w = by.get(i.id)?.[i.market]?.w ?? extra[i.id];
    return { ...i, weekCents: typeof w === "number" && w > 0 && i.nowCents != null && Math.max(w / i.nowCents, i.nowCents / w) <= MAX_RATIO ? w : null };
  });
}

const worth = (i: ValuedItem) => (i.nowCents ?? 0) * i.qty;

/** Dearest first, an item with no price today last. */
export const byValue = <T extends ValuedItem>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => worth(b) - worth(a) || Number(b.nowCents != null) - Number(a.nowCents != null) || a.name.localeCompare(b.name));

export interface SinceBought {
  paid: number;
  now: number;
  diff: number;
  pct: number | null;
  /** lines counted: priced today, with what was paid known */
  counted: number;
  lines: number;
}

/** What one market's items cost against what the same items are worth now. An item with no price today or no cost is left out of both. */
export function sinceBought(items: readonly ValuedItem[], market: string): SinceBought | null {
  const mine = items.filter((i) => i.market === market);
  const both = mine.filter((i) => i.nowCents != null && i.addedCents > 0);
  if (!both.length) return null;
  const paid = both.reduce((n, i) => n + i.addedCents * i.qty, 0);
  const now = both.reduce((n, i) => n + worth(i), 0);
  return { paid, now, diff: now - paid, pct: pctChange(paid, now), counted: both.length, lines: mine.length };
}

/** One market's value now against a week ago, over the items that have both prices. Said only when those items are at least half of the
 *  value: two boxes down 38% are not a collection down 38%. */
export function weekChange(items: readonly BoardItem[], market: string): { from: number; to: number } | null {
  const both = items.filter((i) => i.market === market && i.nowCents != null && i.weekCents != null);
  const to = both.reduce((n, i) => n + worth(i), 0);
  const all = items.reduce((n, i) => n + (i.market === market ? worth(i) : 0), 0);
  if (!both.length || to * 2 < all) return null;
  return { from: both.reduce((n, i) => n + i.weekCents! * i.qty, 0), to };
}

export interface Mover {
  key: string;
  item: BoardItem;
  diff: number;
  pct: number;
}

/** What gained and lost the most money this week, `take` each way. A move that rounds to 0% is not one. */
export function movers(items: readonly BoardItem[], market: string, take = 3): { up: Mover[]; down: Mover[] } {
  const all = items.flatMap((item): Mover[] => {
    if (item.market !== market || item.nowCents == null || item.weekCents == null) return [];
    const pct = pctChange(item.weekCents, item.nowCents);
    return pct ? [{ key: itemKey(item), item, diff: (item.nowCents - item.weekCents) * item.qty, pct }] : [];
  });
  return {
    up: all.filter((m) => m.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, take),
    down: all.filter((m) => m.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, take),
  };
}

/** "1,299.50", "$80" or "12,50" as cents; 0 for an empty or unreadable price (which clears it). */
export function parsePaid(text: string): number {
  let t = text.replace(/[^0-9.,]/g, "");
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 && n < 1e7 ? Math.round(n * 100) : 0;
}
