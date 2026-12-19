// Winners & losers (owner, 2026-12-19: "Hubs + weekly movers + Reddit", the MTGStocks habit loop): today's biggest movers on the
// home page and one named, dated post a week, both read ONLY from data/public/price-history.json (lib/price-history.ts). Pure and
// tested (tests/winners.test.ts): no file, no clock.
//
// A week's edition ends on a THURSDAY (UTC day; day 0, 1 Jan 1970, was a Thursday, so an edition day is a multiple of 7): its
// numbers are complete by Thursday night's import, so Friday's post, weekly email and Discord roundup (the weekend earns most,
// strategy/weekend-rhythm) all carry the same finished week. An edition compares each product's cheapest in-stock price on its
// Thursday with seven days before. Past editions never change (history points are only ever appended, KEEP_DAYS 400), so its URL
// /<region>/winners-losers/<yyyy-mm-dd> is a stable page; one older than the history window shows an honest empty state, never a 404.
//
// What counts as a move (the same bar as the market wrap, guides/more-data.ts weekMoves, plus a money floor): in stock at two or
// more stores on BOTH days, at least MIN_PCT% and MIN_CENTS either way, and at most MAX_PCT% (a bigger jump is a misfiled listing
// far more often than a price). Nothing is estimated and nothing says why a price moved.
import { expandPoints, isoOfDay } from "./price-history-days";
import type { PriceHistory } from "./price-history";

export const EDITION_DAYS = 7;
export const MIN_PCT = 5;
export const MAX_PCT = 50;
/** At least this many cents of the currency (3.00), so a pack's 40-cent wobble is not a "winner". */
export const MIN_CENTS = 300;
export const MIN_STORES = 2;
/** The day-over-day box: a smaller bar (a day moves less than a week), the same floor in money and stores. */
export const DAILY_MIN_PCT = 3;
/** Products per side of an edition, and of the home box. */
export const EDITION_TAKE = 10;
export const BOX_TAKE = 3;
/** An edition with fewer moves than this (both sides together) is noindex: a near-empty week is a thin page. */
export const EDITION_MIN_MOVES = 6;

export interface Mover {
  slug: string;
  before: number;
  after: number;
  /** Whole percent, + up, − down. */
  pct: number;
  /** Stores with it in stock on the later day. */
  stores: number;
}

export interface MoverSet {
  /** The later day (UTC days since 1970) and the day compared with. */
  through: number;
  from: number;
  /** Products in stock at MIN_STORES+ on both days: the pool the moves are drawn from. */
  compared: number;
  winners: Mover[];
  losers: Mover[];
}

export const isEditionDay = (day: number): boolean => Number.isInteger(day) && ((day % 7) + 7) % 7 === 0;

/** "2026-12-17" → its UTC day, or null for anything that is not a real yyyy-mm-dd. */
export function dayOfIso(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const t = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(t)) return null;
  const day = t / 86_400_000;
  return isoOfDay(day) === iso ? day : null;
}

/** The edition days the history holds in full, newest first: Thursdays whose day and the day a week before are both in the file. */
export function editionDays(h: PriceHistory | null): number[] {
  if (!h) return [];
  const out: number[] = [];
  let d = h.through - (((h.through % 7) + 7) % 7);
  for (; d - EDITION_DAYS >= h.since; d -= 7) out.push(d);
  return out;
}

/** The newest complete edition, or null under eight days of history. */
export const latestEdition = (h: PriceHistory | null): number | null => editionDays(h)[0] ?? null;

/** Is the edition `day` inside the history (both of its days held)? An old one past the window is false: its page is an empty state. */
export const editionHeld = (h: PriceHistory | null, day: number): boolean => !!h && isEditionDay(day) && day <= h.through && day - EDITION_DAYS >= h.since;

/**
 * Every product's move between `from` and `through` in one market, by the rules at the top. Winners are the biggest rises, losers
 * the biggest falls, `take` of each, biggest first (ties by slug, so a page renders the same twice).
 */
export function movesBetween(h: PriceHistory | null, market: string, through: number, from: number, { take = EDITION_TAKE, minPct = MIN_PCT, minCents = MIN_CENTS } = {}): MoverSet {
  const base: MoverSet = { through, from, compared: 0, winners: [], losers: [] };
  if (!h || through > h.through || from < h.since || from >= through) return base;
  const all: Mover[] = [];
  for (const [slug, pts] of Object.entries(h.series[market] ?? {})) {
    const s = expandPoints(pts, through, through - from + 1);
    const a = s.find((d) => d.day === from);
    const b = s.find((d) => d.day === through);
    if (!a || !b || a.cents == null || b.cents == null || a.cents <= 0 || a.stores < MIN_STORES || b.stores < MIN_STORES) continue;
    base.compared++;
    const diff = b.cents - a.cents;
    const pct = Math.round((diff / a.cents) * 100);
    if (Math.abs(pct) < minPct || Math.abs(pct) > MAX_PCT || Math.abs(diff) < minCents) continue;
    all.push({ slug, before: a.cents, after: b.cents, pct, stores: b.stores });
  }
  base.winners = all.filter((m) => m.pct > 0).sort((x, y) => y.pct - x.pct || x.slug.localeCompare(y.slug)).slice(0, take);
  base.losers = all.filter((m) => m.pct < 0).sort((x, y) => x.pct - y.pct || x.slug.localeCompare(y.slug)).slice(0, take);
  return base;
}

/** One week's edition (its Thursday and the Thursday before). */
export const edition = (h: PriceHistory | null, market: string, day: number, take = EDITION_TAKE): MoverSet =>
  editionHeld(h, day) ? movesBetween(h, market, day, day - EDITION_DAYS, { take }) : { through: day, from: day - EDITION_DAYS, compared: 0, winners: [], losers: [] };

/**
 * The home page's box: today against yesterday (the history's last two days), BOX_TAKE a side. With fewer than two daily moves it
 * falls back to the last seven days (`span` says which), so the box is never a row of nothing on a quiet day.
 */
export function todaysMovers(h: PriceHistory | null, market: string, take = BOX_TAKE): MoverSet & { span: "day" | "week" | "none" } {
  if (!h || h.through - 1 < h.since) return { through: h?.through ?? 0, from: (h?.through ?? 0) - 1, compared: 0, winners: [], losers: [], span: "none" };
  const day = movesBetween(h, market, h.through, h.through - 1, { take, minPct: DAILY_MIN_PCT });
  if (day.winners.length + day.losers.length >= 2) return { ...day, span: "day" };
  if (h.through - EDITION_DAYS >= h.since) {
    const week = movesBetween(h, market, h.through, h.through - EDITION_DAYS, { take });
    if (week.winners.length + week.losers.length) return { ...week, span: "week" };
  }
  return { ...day, span: day.winners.length + day.losers.length ? "day" : "none" };
}

/** "Week to 17 Dec 2026": the edition's name, in its title, the list and the email. */
export function editionName(day: number): string {
  const d = new Date(day * 86_400_000);
  return `Week to ${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })} ${d.getUTCFullYear()}`;
}

export const editionPath = (region: string, day: number): string => `/${region}/winners-losers/${isoOfDay(day)}`;
export const editionIndexable = (s: MoverSet): boolean => s.winners.length + s.losers.length >= EDITION_MIN_MOVES;
