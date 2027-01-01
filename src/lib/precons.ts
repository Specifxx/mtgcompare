// Commander decks opened: what the 100 cards inside sell for, beside the sealed box (owner, 2027-01-01: "Same with MTG"; DECISIONS.md).
// The decklists are data/precons/decks.json (scripts/precon-decks.ts); the card prices are the day's TCGplayer market prices of exactly
// the printing and finish in the box. Pure: the page passes the rows in. A card with no recent sale is counted, never given a price.
import type { Prices } from "./cards";

/** [TCGplayer card id, copies, finish: 0 normal, 1 foil, 2 etched]. */
export type PreconCard = [id: number, qty: number, finish: 0 | 1 | 2];
export interface Precon {
  /** MTGJSON's file name: the deck's own key. */
  file: string;
  name: string;
  released: string | null;
  /** TCGplayer ids of the sealed deck. */
  box: number[];
  cards: PreconCard[];
  /** Copies with no TCGplayer id. */
  miss: number;
}
export interface PreconFile {
  readAt: string;
  decks: Precon[];
}

interface JsonCard {
  count?: number;
  isFoil?: boolean;
  isEtched?: boolean;
  identifiers?: { tcgplayerProductId?: string; tcgplayerEtchedProductId?: string };
}
export interface JsonDeck {
  name: string;
  releaseDate?: string | null;
  sealedProductUuids?: string[] | null;
  commander?: JsonCard[];
  mainBoard?: JsonCard[];
}

/** An MTGJSON deck as we keep it, or null: no sealed box we can name by id, or not a 100-card deck. */
export function deckFromJson(file: string, d: JsonDeck, boxes: ReadonlyMap<string, number>): Precon | null {
  const box = [...new Set((d.sealedProductUuids ?? []).flatMap((u) => boxes.get(u) ?? []))];
  const sum = new Map<string, PreconCard>();
  let copies = 0, miss = 0;
  for (const c of [...(d.commander ?? []), ...(d.mainBoard ?? [])]) {
    const qty = c.count ?? 1;
    copies += qty;
    const etched = Number(c.identifiers?.tcgplayerEtchedProductId) || 0;
    const id = (c.isEtched && etched) || Number(c.identifiers?.tcgplayerProductId) || 0;
    if (!id) {
      miss += qty;
      continue;
    }
    const finish = c.isEtched ? 2 : c.isFoil ? 1 : 0;
    const k = `${id}|${finish}`;
    const row = sum.get(k);
    if (row) row[1] += qty;
    else sum.set(k, [id, qty, finish]);
  }
  return box.length && copies === 100 ? { file, name: d.name, released: d.releaseDate ?? null, box, cards: [...sum.values()], miss } : null;
}

/** Cards under US$1 count as nothing in the headline: a shop rarely buys them (the same floor as the box worth pages). */
export const BULK_CENTS = 100;
export const TOP_CARDS = 10;

export interface PreconTop {
  id: number;
  n: string;
  set: string;
  s: string;
  q: number;
  f: 0 | 1 | 2;
  /** One copy, US cents. */
  c: number;
}
export interface PreconValue {
  file: string;
  name: string;
  released: string | null;
  box: number[];
  /** US cents: cards of BULK_CENTS or more, and how many of them. */
  value: number;
  cards: number;
  /** US cents: every card that had a recent sale. */
  all: number;
  /** Copies with no recent sale (or no id). */
  unpriced: number;
  top: PreconTop[];
}
export interface PreconValuesFile {
  pricesAt: string;
  decks: PreconValue[];
}

export interface PreconCardRow {
  n: string;
  set: string;
  s: string;
  p: Prices;
}

/** A deck at the day's prices of exactly the printings in the box. Null when more than five copies have no price: too little to total. */
export function preconValue(d: Precon, cardOf: (id: number) => PreconCardRow | undefined): PreconValue | null {
  const priced: PreconTop[] = [];
  let all = 0, unpriced = d.miss;
  for (const [id, q, f] of d.cards) {
    const c = cardOf(id);
    const cents = c?.p[f] ?? null;
    if (!c || !cents) {
      unpriced += q;
      continue;
    }
    all += cents * q;
    priced.push({ id, n: c.n, set: c.set, s: c.s, q, f, c: cents });
  }
  if (unpriced > 5) return null;
  const worth = priced.filter((x) => x.c >= BULK_CENTS);
  return {
    file: d.file, name: d.name, released: d.released, box: d.box, all, unpriced,
    value: worth.reduce((n, x) => n + x.c * x.q, 0),
    cards: worth.reduce((n, x) => n + x.q, 0),
    top: [...priced].sort((a, b) => b.c - a.c || a.id - b.id).slice(0, TOP_CARDS),
  };
}

/** How old the card prices may be before a page stops showing deck values. */
export const PRECON_MAX_AGE_HOURS = 96;
export const preconsFresh = (pricesAt: string, now: number): boolean => {
  const t = Date.parse(pricesAt);
  return Number.isFinite(t) && now - t < PRECON_MAX_AGE_HOURS * 3_600_000;
};
