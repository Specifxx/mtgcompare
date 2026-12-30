// WHO SEES HOW MUCH PRICE HISTORY (owner, 2026-12-30: "for non-premium accounts, they can only see like a 1-day change and a 7-day
// change. Whereas for premium users, they get the full price history data. So the site should default to a 7-day change"). The same
// file on every site with a price chart.
//
// The rule: a page and a quick view carry the last 7 days only, whoever asks (they are one copy for everybody). 30 days, 3 months and
// All are shown with a padlock; a press says what Premium adds and links to /premium, and a member's browser fetches the full series.
// A range is offered only where we have recorded that many days: a longer one would sell a history that does not exist.
//
// The full series is the shops' own prices only. TCGplayer's, eBay's and Amazon's terms do not let their data be sold, so those lines
// stay in the free 7 days and never reach a paid range (DECISIONS.md, 2026-12-30).

/** Days of change a visitor without Premium sees. */
export const FREE_HISTORY_DAYS = 7;
/** The daily values that takes: the day 7 days ago up to today. */
export const FREE_WINDOW = FREE_HISTORY_DAYS + 1;

export const HISTORY_RANGES = [
  { key: "1D", days: 1, aria: "1 day" },
  { key: "7D", days: 7, aria: "7 days" },
  { key: "30D", days: 30, aria: "30 days" },
  { key: "3M", days: 90, aria: "3 months" },
  { key: "All", days: Infinity, aria: "All recorded days" },
] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number]["key"];

export const DEFAULT_RANGE: HistoryRange = "7D";
export const daysOf = (key: HistoryRange): number => HISTORY_RANGES.find((r) => r.key === key)!.days;
export const isFreeRange = (key: HistoryRange): boolean => daysOf(key) <= FREE_HISTORY_DAYS;

/** The ranges a chart offers when `recorded` days of the full series exist: 1D and 7D always, a longer one only where it shows more than the one before it. */
export function rangesFor(recorded: number): (typeof HISTORY_RANGES)[number][] {
  return HISTORY_RANGES.filter((r) => r.days <= FREE_HISTORY_DAYS || recorded > (r.days === Infinity ? FREE_WINDOW : r.days + 1));
}

/** Change-points trimmed to the last `days` days up to `through`: the value that held on the first of them opens the window. */
export function windowPoints<P extends readonly [number, ...unknown[]]>(pts: readonly P[] | null | undefined, through: number, days: number = FREE_WINDOW): P[] {
  if (!pts?.length) return [];
  const from = through - days + 1;
  let i = 0;
  while (i + 1 < pts.length && pts[i + 1][0] <= from) i++;
  return pts.slice(i).map((p) => (p[0] < from ? ([from, ...p.slice(1)] as unknown as P) : p));
}

/** Days recorded, from a series' first change-point to `through`. */
export const recordedDays = (pts: readonly (readonly [number, ...unknown[]])[] | null | undefined, through: number): number => (pts?.length ? Math.max(0, through - pts[0][0] + 1) : 0);

/** Dated points ([ISO day, value], one a day) trimmed to the free window ending on `through` (an ISO day; the last point's by default). */
export function windowDated<P extends readonly [string, ...unknown[]]>(points: readonly P[], through: string | undefined = points[points.length - 1]?.[0], days: number = FREE_WINDOW): P[] {
  if (!through) return [];
  const from = new Date(Date.parse(through.slice(0, 10)) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  return points.filter((p) => p[0].slice(0, 10) >= from);
}
