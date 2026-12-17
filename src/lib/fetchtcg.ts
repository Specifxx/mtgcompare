// Fetch TCG's price of a Magic single in Australia and New Zealand (owner, 2026-12-17: "Fetch in more places"; Fetch's partner
// feed, Dhanish Semar's terms 2026-10-28). Read by the card page and drawn as a paid row (Ad tag) under eBay and TCGplayer, shown
// only to visitors whose region is Australia or New Zealand (components/FetchCardRow.tsx): never ranked, never the cheapest, a
// deal, an alert, the feed, history or a structured-data price, and always in Fetch's own currency (A$ or NZ$), never converted.
//
// The feed is NEVER committed (data/ is public with the source): scripts/fetch-fetchtcg.ts runs in every build and writes
// data/fetch-live/<au|nz>.json, git-ignored, which this file reads. Links carry our referral code (lib/affiliate.ts fetchAffiliateUrl).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export type FetchMarket = "au" | "nz";

export interface FetchLiveCard {
  /** set name as Fetch writes it */
  s: string;
  /** collector number */
  no: string;
  /** card name */
  n: string;
  /** "Normal", "Foil", ... */
  f: string;
  /** condition the price is for (Near Mint, else the best raw condition) */
  c: string;
  /** cents in the feed's currency */
  p: number;
  /** Fetch's own page */
  u: string;
}
export interface FetchLiveFile {
  fetchedAt: string;
  currency: "AUD" | "NZD";
  cards: FetchLiveCard[];
}
export interface FetchRow {
  finish: string;
  condition: string;
  priceCents: number;
  url: string;
}
export interface FetchRows {
  currency: "AUD" | "NZD";
  rows: FetchRow[];
  /** ISO time the build fetched the feed */
  at: string;
}

export const FETCH_LIVE_DIR = path.join("data", "fetch-live");
/** Fetch's prices are ignored once the file is older than this. */
export const FETCH_MAX_AGE_MS = 3 * 86400e3;

/** Lower case, accents and punctuation gone: "Commander: Marvel's" and "commander marvels" are the same. */
export const normName = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+]+/g, "");

/** "001", "1" and "1/280" are the same Magic collector number (TCGplayer writes no set total). */
export const numKey = (n: string) => n.toUpperCase().replace(/\s+/g, "").split("/")[0].replace(/^0+(?=\d)/, "");

/**
 * The feed's game that is Magic: the game id whose in-stock listings most often sit in a set we know by name, and only when at
 * least half of them do (a game that merely shares a few set names never qualifies). Null when nothing qualifies.
 */
export function pickGame(products: { gameId: string; set: string }[], ourSets: Set<string>): string | null {
  const seen = new Map<string, { all: number; ours: number }>();
  for (const p of products) {
    const g = seen.get(p.gameId) ?? { all: 0, ours: 0 };
    g.all++;
    if (ourSets.has(normName(p.set))) g.ours++;
    seen.set(p.gameId, g);
  }
  let best: string | null = null;
  let bestOurs = 0;
  for (const [id, g] of seen) if (g.ours >= 20 && g.ours * 2 >= g.all && g.ours > bestOurs) [best, bestOurs] = [id, g.ours];
  return best;
}

const cache = new Map<FetchMarket, { index: Map<string, FetchLiveCard[]>; at: string; currency: "AUD" | "NZD" } | null>();

function load(market: FetchMarket) {
  if (cache.has(market)) return cache.get(market)!;
  let out: { index: Map<string, FetchLiveCard[]>; at: string; currency: "AUD" | "NZD" } | null = null;
  try {
    const file = path.join(process.cwd(), FETCH_LIVE_DIR, `${market}.json`);
    if (existsSync(file)) {
      const f = JSON.parse(readFileSync(file, "utf8")) as FetchLiveFile;
      const want = market === "au" ? "AUD" : "NZD";
      if (f && Array.isArray(f.cards) && typeof f.fetchedAt === "string" && f.currency === want && Date.now() - Date.parse(f.fetchedAt) <= FETCH_MAX_AGE_MS) {
        const index = new Map<string, FetchLiveCard[]>();
        for (const c of f.cards) {
          const k = `${normName(c.s)}|${numKey(c.no)}`;
          const a = index.get(k);
          if (a) a.push(c);
          else index.set(k, [c]);
        }
        out = { index, at: f.fetchedAt, currency: want };
      }
    }
  } catch {
    out = null;
  }
  cache.set(market, out);
  return out;
}

/** Rows from an index entry: listings of exactly this card (same set, same number, same full name), the cheapest per finish. */
export function rowsFrom(hits: FetchLiveCard[] | undefined, name: string): FetchRow[] {
  if (!hits?.length) return [];
  const want = normName(name);
  const same = hits.filter((h) => normName(h.n) === want);
  // Two different cards on one number in one set: no row. A wrong price is worse than none.
  if (!same.length || same.length !== hits.length) return [];
  const byFinish = new Map<string, FetchLiveCard>();
  for (const h of same) {
    if (!(h.p > 0)) continue;
    const have = byFinish.get(h.f);
    if (!have || h.p < have.p) byFinish.set(h.f, h);
  }
  return [...byFinish.values()]
    .sort((a, b) => (a.f === "Normal" ? -1 : b.f === "Normal" ? 1 : a.f.localeCompare(b.f)))
    .map((h) => ({ finish: h.f, condition: h.c, priceCents: h.p, url: h.u }));
}

/** Fetch's in-stock listings of this card in one market, or null. Needs the set name AND the collector number. */
export function fetchRowsFor(card: { name: string; number: string | null; setName: string | null }, market: FetchMarket): FetchRows | null {
  const l = load(market);
  if (!l || !card.number || !card.setName) return null;
  const rows = rowsFrom(l.index.get(`${normName(card.setName)}|${numKey(card.number)}`), card.name);
  return rows.length ? { currency: l.currency, rows, at: l.at } : null;
}

const GRADED = /^(psa|cgc|beckett|bgs|tag|pcg|ark|sgc)\b/i;

/** Cents from Fetch's price (a number in dollars). */
export const cents = (dollars: number) => Math.round(dollars * 100);

/** Near Mint if listed, else the cheapest raw (not graded, not Damaged) condition. */
export function pickCondition(conds: { condition: string; price: number }[]): { condition: string; price: number } | null {
  const raw = conds.filter((c) => c && typeof c.price === "number" && c.price > 0 && !GRADED.test(c.condition) && !/damaged/i.test(c.condition));
  const nm = raw.filter((c) => /^(near mint|mint)$/i.test(c.condition)).sort((a, b) => a.price - b.price)[0];
  return nm ?? raw.sort((a, b) => a.price - b.price)[0] ?? null;
}
