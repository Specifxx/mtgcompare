// Set-launch reveal hubs (owner, 2026-12-19: "Hubs + weekly movers + Reddit", the traffic-plateau plan; DECISIONS.md): while a set is
// on pre-order, its pre-order page also shows every card TCGplayer has listed for it so far, newest first, with TCGplayer's market price
// where presale sales give one. "<set> spoilers" and "<set> card list" are the searches each new set brings (competitor teardown,
// 14 Dec), and the pre-order page is the set's indexed page before release.
//
// Nothing here is typed by hand: the cards are the import's own data/cards/sets/<slug>.json (scripts/card-import.ts, TCGplayer via
// TCGCSV), so new reveals appear on the next daily import. `since` is the day our import first saw the card, which is when TCGplayer
// listed it, at the latest; the cards the import found on its first read of a set share that day. No pull rates, no invented price.
import { cardValue, readSet, readSets, type CardRow, type CardSet } from "./cards";

/** Cards shown before "Show every revealed card". */
export const REVEALS_SHOWN = 24;
/** "New this week": cards first seen in the last this-many days. */
export const NEW_DAYS = 7;
/** The dearest priced cards picked out above the gallery. */
export const CHASE_SO_FAR = 4;

export interface RevealCard {
  set: string;
  s: string;
  n: string;
  no: string;
  r: string | null;
  id: number;
  /** TCGplayer market price, US cents (dearest finish); 0 = no sale yet. */
  v: number;
  since: string;
}

export interface Reveals {
  /** The card sets read (the main set and its Commander decks), main first. */
  sets: Pick<CardSet, "slug" | "name">[];
  /** Every revealed card, newest first, then by collector number. */
  cards: RevealCard[];
  /** Cards first seen in the last NEW_DAYS days. */
  fresh: number;
  /** The dearest priced cards, at most CHASE_SO_FAR. */
  chase: RevealCard[];
  /** The newest `since`. */
  latest: string | null;
}

/** The card sets of one sealed set: the one whose `sealed` is its code, then "Commander: <that name>". */
export function revealSetsOf(all: readonly Pick<CardSet, "slug" | "name" | "sealed">[], code: string): Pick<CardSet, "slug" | "name">[] {
  const main = all.find((s) => s.sealed === code);
  if (!main) return [];
  const cmd = all.find((s) => s.name === `Commander: ${main.name}`);
  return cmd ? [main, cmd] : [main];
}

function numberKey(no: string): number {
  const m = /\d+/.exec(no);
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER;
}

/** Pure: the hub's figures from the card rows. `today` is YYYY-MM-DD. */
export function buildReveals(sets: { slug: string; name: string; cards: readonly CardRow[] }[], today: string): Reveals {
  const cards: RevealCard[] = [];
  for (const s of sets) {
    for (const c of s.cards) cards.push({ set: s.slug, s: c.s, n: c.n, no: c.no, r: c.r, id: c.id, v: cardValue(c.p) ?? 0, since: c.since });
  }
  cards.sort((a, b) => b.since.localeCompare(a.since) || numberKey(a.no) - numberKey(b.no) || a.n.localeCompare(b.n));
  const cut = new Date(Date.parse(`${today}T00:00:00Z`) - NEW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const fresh = cards.filter((c) => c.since > cut).length;
  const chase = cards
    .filter((c) => c.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, CHASE_SO_FAR);
  return { sets: sets.map(({ slug, name }) => ({ slug, name })), cards, fresh, chase, latest: cards[0]?.since ?? null };
}

/** The hub for one sealed set code, read from data/cards; null when TCGplayer lists none of its cards yet. */
export function revealsFor(code: string, today: string): Reveals | null {
  const sets = revealSetsOf(readSets().sets, code);
  if (!sets.length) return null;
  const r = buildReveals(
    sets.map((s) => ({ slug: s.slug, name: s.name, cards: readSet(s.slug) })),
    today,
  );
  return r.cards.length ? r : null;
}

/** Cards grouped by the day they were first seen, newest day first (the gallery's headings). */
export function byDay(cards: readonly RevealCard[]): { day: string; cards: RevealCard[] }[] {
  const out: { day: string; cards: RevealCard[] }[] = [];
  for (const c of cards) {
    const last = out[out.length - 1];
    if (last && last.day === c.since) last.cards.push(c);
    else out.push({ day: c.since, cards: [c] });
  }
  return out;
}
