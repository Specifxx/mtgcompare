// What a card page says beyond its one price (2026-12-07; DECISIONS.md "Card pages answer the buyer's next questions").
//
// November 2026's core update erased card pages of 1,000 to 2,500 characters across the network and kept the ones that carried
// their own data. This page had a price, two buttons and a sentence. cardRead adds the three answers a buyer wants next, all
// computed from the day's TCGplayer market prices and nothing else: where the card ranks in its set, what the foil costs against
// the normal printing, and which printing of the same card is cheapest. Pure: no file reads here (the page passes the rows in).
// Rules may only stay silent: a figure that cannot be computed is left out, never guessed.
import type { CardRow, Prices } from "./cards";

export interface Printing {
  set: string;
  s: string;
  no: string;
  id: number;
  /** Its cheapest finish with a recent sale, in cents: what one copy costs. Always over 0 here. */
  v: number;
  /** That finish: 0 normal, 1 foil, 2 etched foil. */
  f: 0 | 1 | 2;
  /** This page's own printing. */
  self: boolean;
}

export interface CardRead {
  /** 1 = the most expensive priced card of its set, by each card's cheapest finish; null when this card has no price. */
  rank: number | null;
  /** Priced cards in the set. */
  priced: number;
  /** The median of the set's priced cards (cheapest finish each), cents; null under 5 priced cards. */
  median: number | null;
  /** Foil price over normal price (1.5 = half again), only when both sold; null otherwise. */
  foilRatio: number | null;
  /** Every priced printing of this exact name by its cheapest finish, cheapest first, this one included. Empty when it is the only one. */
  printings: Printing[];
  /** How many priced printings exist in all (printings is cut to `max`). */
  printingCount: number;
  /** The cheapest OTHER printing when it costs less than this one. */
  cheaper: Printing | null;
}

export const PRINTINGS_SHOWN = 12;
export const FINISH = ["Normal", "Foil", "Etched foil"] as const;

/** One printing of the card's name, as the page reads it from that set's file. */
export interface SameName {
  set: string;
  s: string;
  no: string;
  id: number;
  n: string;
  p: Prices;
}

/** The cheapest finish with a recent sale: [cents, finish], or null. */
export function cheapestFinish(p: Prices): [number, 0 | 1 | 2] | null {
  let best: [number, 0 | 1 | 2] | null = null;
  for (const f of [0, 1, 2] as const) {
    const v = p[f];
    if (typeof v === "number" && v > 0 && (!best || v < best[0])) best = [v, f];
  }
  return best;
}

export function cardRead(c: CardRow, setCards: readonly CardRow[], sameName: readonly SameName[], max = PRINTINGS_SHOWN): CardRead {
  // Rank and median by what ONE COPY costs (each card's cheapest finish), the same figure the printings table compares.
  const own = cheapestFinish(c.p);
  const values = setCards.map((x) => cheapestFinish(x.p)?.[0] ?? 0).filter((v) => v > 0).sort((a, b) => a - b);
  const priced = values.length;
  const rank = own ? values.filter((v) => v > own[0]).length + 1 : null;
  const median = priced >= 5 ? (priced % 2 ? values[(priced - 1) / 2] : Math.round((values[priced / 2 - 1] + values[priced / 2]) / 2)) : null;
  const [normal, foil] = c.p;
  const foilRatio = normal && foil && normal > 0 && foil > 0 ? foil / normal : null;

  const all: Printing[] = [];
  for (const r of sameName) {
    const low = r.n === c.n ? cheapestFinish(r.p) : null;
    if (low) all.push({ set: r.set, s: r.s, no: r.no, id: r.id, v: low[0], f: low[1], self: r.id === c.id });
  }
  all.sort((a, b) => a.v - b.v || a.id - b.id);
  const others = all.filter((p) => !p.self);
  if (!others.length) return { rank, priced, median, foilRatio, printings: [], printingCount: all.length, cheaper: null };
  // Keep this printing in the list even when it is past the cut.
  let shown = all.slice(0, max);
  const self = all.find((p) => p.self);
  if (self && !shown.includes(self)) shown = [...shown.slice(0, max - 1), self];
  // Against what one copy of THIS printing costs (its cheapest finish), never its foil headline.
  const cheaper = own && others[0].v < own[0] ? others[0] : null;
  return { rank, priced, median, foilRatio, printings: shown, printingCount: all.length, cheaper };
}

/** "1st", "2nd", "23rd". */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "1.5x" style, one decimal, never "1.0x" for a real gap. */
export function times(ratio: number): string {
  return `${ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10}×`;
}
