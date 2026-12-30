// /price-report (2026-12-30, ported from DexCompare): what current Magic sealed product costs in the US now, against 30 and 60 days before, in one dated table
// anybody may quote. Assistants other than ChatGPT hardly ever cite a shop's product page: they cite dated reports, comparisons and
// guides (DECISIONS.md, 2026-12-30). The daily shop price history is ours alone, so this is a page no
// other site can write.
//
// THE FIGURE is a typical price, not one day's: the MEDIAN over seven days of the cheapest in-stock price in the US each day from
// independent shops alone (lib/store-history.ts): the table is a file anybody may take, and TCGplayer's price is not ours to give away. One shop listing or selling out moves a single day's cheapest price; it does not move this. A product needs MIN_DAYS of
// the seven days with stock at two or more sellers, in every window it is given a figure for; otherwise that cell is empty, never guessed.
// Pre-orders are shown apart and are in no average. Pure except loadPriceReport; every number is a fact of the snapshots, with no forecast.
import { dailySeries, isoOfDay, type DayValue, type PriceHistory } from "./price-history";
import { statsInMarket } from "./public-data/joins";
import { ensureLiveData } from "./public-data/live";
import { SET_BY_CODE } from "./sets";
import { readStoreHistory } from "./store-history";

export const REPORT_MARKET = "US";
/** Sets released in the last this many months, and the ones on pre-order. */
export const REPORT_MONTHS = 24;
export const WINDOW_DAYS = 7;
export const MIN_DAYS = 4;
/** Sellers with stock on a day for it to count: one shop's price is not a market's. */
export const MIN_SELLERS = 2;

export interface ReportProduct {
  slug: string;
  name: string;
  productType: string;
  setCode: string | null;
}

export interface ReportRow {
  slug: string;
  name: string;
  type: string;
  setName: string;
  released: string;
  /** Cents: the typical price over the last seven days, and over the seven days ending 30 and 60 days before. */
  now: number;
  ago30: number | null;
  ago60: number | null;
  pct30: number | null;
  pct60: number | null;
  sellers: number;
}

/** A set that came out inside the history: its price over the seven days from release, against now. */
export interface LaunchRow {
  slug: string;
  name: string;
  setName: string;
  released: string;
  launch: number;
  now: number;
  pct: number;
}

export interface ReportGroup {
  key: "boxes" | "collector" | "bundles" | "commander";
  title: string;
  /** The words in a sentence: "Play Booster boxes". */
  plural: string;
  rows: ReportRow[];
  /** The middle change of the group's rows that have one, in %, and how many those are. */
  median30: number | null;
  median60: number | null;
  compared: number;
}

export interface PriceReport {
  /** The last day read (YYYY-MM-DD) and the first day of our history. */
  through: string;
  since: string;
  groups: ReportGroup[];
  preorders: ReportRow[];
  launches: LaunchRow[];
  products: number;
}

const GROUPS: readonly { key: ReportGroup["key"]; title: string; plural: string; types: readonly string[] }[] = [
  { key: "boxes", title: "Play Booster boxes", plural: "Play Booster boxes", types: ["Play Booster Box"] },
  { key: "collector", title: "Collector Booster boxes", plural: "Collector Booster boxes", types: ["Collector Booster Box"] },
  { key: "bundles", title: "Bundles", plural: "Bundles", types: ["Bundle"] },
  { key: "commander", title: "Commander decks", plural: "Commander decks", types: ["Commander Deck"] },
];

const REPORT_TYPES = new Set(GROUPS.flatMap((g) => g.types));

export function median(v: readonly number[]): number | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** The typical price over the WINDOW_DAYS ending on `end`, or null with fewer than MIN_DAYS good days. */
export function typicalOver(days: readonly DayValue[], end: number): number | null {
  const v = days.filter((d) => d.day > end - WINDOW_DAYS && d.day <= end && d.cents != null && d.stores >= MIN_SELLERS).map((d) => d.cents as number);
  return v.length >= MIN_DAYS ? median(v) : null;
}

const pct = (now: number, then: number | null): number | null => (then ? Math.round((now / then - 1) * 100) : null);

const monthsBefore = (day: string, months: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
};

export function buildPriceReport(h: PriceHistory, products: readonly ReportProduct[], market = REPORT_MARKET): PriceReport {
  const through = isoOfDay(h.through);
  const since = isoOfDay(h.since);
  const cutoff = monthsBefore(through, REPORT_MONTHS);
  const rows: ReportRow[] = [];
  const launches: LaunchRow[] = [];
  for (const p of products) {
    const set = p.setCode ? SET_BY_CODE.get(p.setCode) : undefined;
    if (!set || set.releaseDate < cutoff || !REPORT_TYPES.has(p.productType)) continue;
    const days = dailySeries(h, market, p.slug, 400);
    const now = typicalOver(days, h.through);
    if (now == null) continue;
    const ago30 = typicalOver(days, h.through - 30);
    const ago60 = typicalOver(days, h.through - 60);
    rows.push({ slug: p.slug, name: p.name, type: p.productType, setName: set.name, released: set.releaseDate, now, ago30, ago60, pct30: pct(now, ago30), pct60: pct(now, ago60), sellers: days[days.length - 1].stores });
    const out = Math.floor(Date.parse(`${set.releaseDate}T00:00:00Z`) / 86_400_000);
    // Two weeks after release at the least: before that "release week" and "now" are nearly the same days.
    if (out >= h.since && h.through - out >= 2 * WINDOW_DAYS) {
      const launch = typicalOver(days, out + WINDOW_DAYS - 1);
      if (launch != null) launches.push({ slug: p.slug, name: p.name, setName: set.name, released: set.releaseDate, launch, now, pct: pct(now, launch)! });
    }
  }
  // Biggest rise first; the products with no figure 30 days back last.
  const byChange = (a: ReportRow, b: ReportRow) => (b.pct30 ?? -Infinity) - (a.pct30 ?? -Infinity) || b.now - a.now || a.slug.localeCompare(b.slug);
  const out = rows.filter((r) => r.released <= through);
  const groups = GROUPS.map(({ types, ...g }): ReportGroup => {
    const mine = out.filter((r) => types.includes(r.type)).sort(byChange);
    const c30 = mine.flatMap((r) => (r.pct30 == null ? [] : [r.pct30]));
    const c60 = mine.flatMap((r) => (r.pct60 == null ? [] : [r.pct60]));
    return { ...g, rows: mine, median30: median(c30), median60: median(c60), compared: c30.length };
  }).filter((g) => g.rows.length);
  return {
    through,
    since,
    groups,
    preorders: rows.filter((r) => r.released > through).sort(byChange),
    launches: launches.sort((a, b) => b.released.localeCompare(a.released) || a.pct - b.pct || a.slug.localeCompare(b.slug)),
    products: rows.length,
  };
}

/** Today's report from the files the site serves; null with no history to read. */
export async function loadPriceReport(): Promise<PriceReport | null> {
  await ensureLiveData();
  const h = readStoreHistory();
  if (!h) return null;
  const products = statsInMarket(REPORT_MARKET).map(({ p }) => ({ slug: String(p.slug), name: String(p.name), productType: String(p.productType), setCode: (p.setCode as string | null) ?? null }));
  return buildPriceReport(h, products);
}

/** "December 2026" */
export const monthOf = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** A change in words: "up 7%", "down 15%", "level". */
export const changeWords = (p: number): string => (p === 0 ? "level" : `${p > 0 ? "up" : "down"} ${Math.abs(p)}%`);

/** The report as a CSV file: one line a product, prices in US dollars, an empty cell where we have no figure. */
export function reportCsv(r: PriceReport, origin: string): string {
  const cell = (v: string | number | null) => (v == null ? "" : typeof v === "number" ? String(v) : /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const usd = (c: number | null) => (c == null ? null : (c / 100).toFixed(2));
  const head = ["product", "type", "set", "released", "price_usd", "price_30_days_before_usd", "price_60_days_before_usd", "change_30_days_pct", "change_60_days_pct", "sellers_in_stock", "as_of", "source"];
  const lines = [...r.groups.flatMap((g) => g.rows), ...r.preorders].map((x) =>
    [x.name, x.type, x.setName, x.released, usd(x.now), usd(x.ago30), usd(x.ago60), x.pct30, x.pct60, x.sellers, r.through, `${origin}/us/p/${x.slug}`].map(cell).join(","),
  );
  return [head.join(","), ...lines].join("\n") + "\n";
}

/** Do the days the "30 days before" figure is made of touch Black Friday week? A rise since then is partly a sale ending, so the page says so. */
export function duringBlackFriday(through: string): boolean {
  const end = Date.parse(`${through}T00:00:00Z`) / 86_400_000 - 30;
  const nov1 = new Date(Date.UTC(new Date(end * 86_400_000).getUTCFullYear(), 10, 1));
  const friday = nov1.getTime() / 86_400_000 + ((4 - nov1.getUTCDay() + 7) % 7) + 22; // the day after the fourth Thursday
  return end >= friday - 4 && end - (WINDOW_DAYS - 1) <= friday + 3; // Monday to Cyber Monday
}
