// WHAT THIS BROWSER OPENED, and the order it puts products in (owner, 2026-12-27: suggestions should fit the visitor). The same file on
// DexCompare and MTG Compare. The "Suggested for you" panel it was written for went on 2027-01-01 (8 clicks in 1,349 showings; the "last
// looked at" bar, lib/last-looked.ts, took its place). Still used by the cheaper finds (lib/cheaper-find.ts) and DexCompare's leaderboard
// test (lib/leaderboard.ts). Pure apart from readSeen and noteSeen; what was opened never leaves the browser.

/** The product a page is about, by its last path part: never suggested on its own page. Pure. */
export function withoutThisPage<T extends { slug: string }>(items: readonly T[], path: string): T[] {
  const last = (path || "/").split("?")[0].split("/").filter(Boolean).pop() ?? "";
  return items.filter((i) => i.slug !== last);
}

/** The product, card and set slugs in a page's address ("/us/p/<product>", "/sets/<set>", "/card-prices/<set>/<card>"), or none. Pure. */
export function slugsOf(path: string): string[] {
  const m = /^\/(?:[a-z]{2}\/)?(?:p|card|sealed|sets|card-prices)\/([a-z0-9-]{2,160})(?:\/([a-z0-9-]{2,160}))?\/?$/.exec((path || "/").split("?")[0]);
  return m ? [m[2], m[1]].filter((x): x is string => !!x) : [];
}

/** What was opened, newest first, no repeats, twelve at most. Pure. */
export function addSeen(seen: readonly string[], path: string): string[] {
  return [...new Set([...slugsOf(path), ...seen])].slice(0, 12);
}

/** First words that name a kind of product, not a set. */
const GENERIC = new Set(["commander", "universes", "assorted", "secret", "magic", "pokemon", "pokmon", "riftbound", "japanese", "booster"]);
/** Two slugs open with the same set name ("foundations-play-booster-box", "foundations-bundle"). Pure. */
export function sameSet(a: string, b: string): boolean {
  const x = a.split("-");
  const y = b.split("-");
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n >= 2 || (n === 1 && x[0].length >= 7 && !GENERIC.has(x[0]));
}

export interface Suggestable {
  slug: string;
  /** The product's set as the site writes it in an address: a slug, or a short code that stands in card addresses ("ogn"). */
  set?: string | null;
}

/**
 * Products of the sets this visitor opened come first, the most recently opened set first; then the site's own order (most popular).
 * `personal` is true only when at least one product earned its place that way.
 * Pure.
 */
export function suggestOrder<T extends Suggestable>(pool: readonly T[], seen: readonly string[]): { items: T[]; personal: boolean } {
  const rank = (t: T) => {
    const i = seen.findIndex((s) => s === t.slug || (!!t.set && (s === t.set || s.split("-").includes(t.set))) || sameSet(s, t.slug));
    return i < 0 ? seen.length : i;
  };
  const ranked = pool.map((t, i) => ({ t, i, r: rank(t) })).sort((a, b) => a.r - b.r || a.i - b.i);
  return { items: ranked.map((x) => x.t), personal: ranked.some((x) => x.r < seen.length) };
}

const SEEN_KEY = "sfy-seen"; // localStorage: the slugs this browser opened here; never sent anywhere

export function readSeen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 12) : [];
  } catch {
    return [];
  }
}
/** Notes this page and returns what was opened, newest first. */
export function noteSeen(path: string): string[] {
  const seen = addSeen(readSeen(), path);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* storage refused: nothing is remembered */
  }
  return seen;
}
