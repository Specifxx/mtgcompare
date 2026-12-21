// "Price" or "Price + shipping": how the product page's price table ranks (the visitor's choice; the default stays price, the site's
// ranking rule: in stock first, then cheapest). Pure and client-safe: the table's rows re-rank in the browser when the toggle changes.

export type ShipMode = "price" | "total";

export interface RankableRow {
  open: boolean;
  cents: number;
  /** The cheapest measured shipping for the row (cents), or null when unknown. */
  ship: { min: number } | null;
}

/**
 * The rows in the order the mode ranks them. "price": as given (the server's order). "total": the open rows with known shipping by
 * price + their cheapest measured shipping (ties keep the server's order), then the open rows whose shipping is unknown (in price
 * order, as given), then the rest (sold out, not checked) as given.
 */
export function rankRows<T extends RankableRow>(rows: readonly T[], mode: ShipMode): T[] {
  if (mode !== "total") return [...rows];
  const idx = new Map(rows.map((r, i) => [r, i]));
  const known = rows.filter((r) => r.open && r.ship);
  known.sort((a, b) => a.cents + a.ship!.min - (b.cents + b.ship!.min) || idx.get(a)! - idx.get(b)!);
  return [...known, ...rows.filter((r) => r.open && !r.ship), ...rows.filter((r) => !r.open)];
}

/**
 * The median delivered total (price + cheapest measured shipping) of the open rows whose shipping is measured, and how many there are:
 * the median on the same basis as the "Price + shipping" headline (Reddit feedback, 2026-12-21). Null under 3 such rows. A row whose
 * shipping is unknown is left out, never counted as free.
 */
export function medianDelivered<T extends RankableRow>(rows: readonly T[]): { cents: number; stores: number } | null {
  const totals = rows.filter((r) => r.open && r.ship).map((r) => r.cents + r.ship!.min).sort((a, b) => a - b);
  if (totals.length < 3) return null;
  const m = totals.length >> 1;
  return { cents: totals.length % 2 ? totals[m] : Math.round((totals[m - 1] + totals[m]) / 2), stores: totals.length };
}
