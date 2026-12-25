// "SELL IT" (prototype, 2026-12-21; DECISIONS.md "Sell view prototype"). A Reddit reader asked to compare selling offers, not only
// buying ones. The card page gets one block: what Card Kingdom pays for this exact printing today, in cash or store credit, by
// condition, and what is left after the seller's own postage. Card Kingdom first because it is the one buyer whose WHOLE buylist is a
// public file (api.cardkingdom.com/api/v2/pricelist, read once a day by scripts/buylist.ts in GitHub Actions). More buyers join only
// with a public list of their own; a buyer is never scraped.
//
// MATCHING: by id only. Card Kingdom's row carries Scryfall's id of the printing; Scryfall's bulk file gives that printing's TCGplayer
// id; our card pages are keyed by TCGplayer id. Never by title. Rules may only refuse (finishes TCGplayer files under another id, a
// buy price out of band, a card under US$1, Card Kingdom not buying).
//
// EVERY RULE BELOW IS CARD KINGDOM'S OWN, sourced and dated; never a guess:
//   • condition: "Payments for cards are done by a percentage system based on the NM buy price for a card", the table on
//     https://www.cardkingdom.com/purchasing/how_to_sell (read 2026-12-21): CONDITION_TIERS. Cards below Good are returned.
//   • store credit: "Card Kingdom offers a 30% bonus for store credit payments … based on the entire order and not per individual
//     card" (Card Kingdom support, "I'm a first time seller", read 2026-12-21): CREDIT_BONUS.
//   • postage is the seller's own cost: Card Kingdom's page states none, so the block takes the seller's figure and never invents one.
// Pure: no fs, no network; pages and tests import it.

export type BuyerKey = "ck";
export const BUYERS: Record<BuyerKey, { name: string; sellUrl: (cardName: string) => string; rulesUrl: string; creditUrl: string }> = {
  ck: {
    name: "Card Kingdom",
    sellUrl: (n) => `https://www.cardkingdom.com/purchasing/mtg_singles?filter%5Bsearch%5D=mtg_advanced&filter%5Bname%5D=${encodeURIComponent(n)}`,
    rulesUrl: "https://www.cardkingdom.com/purchasing/how_to_sell",
    creditUrl: "https://cardkingdom.freshdesk.com/support/solutions/articles/3000093663-i-m-a-first-time-seller-how-do-i-sell-my-cards-",
  },
};

/** One row of Card Kingdom's price list (the fields we read). */
export interface CkRow {
  name: string;
  edition?: string;
  variation?: string;
  is_foil: string | boolean;
  price_buy: string | number;
  qty_buying: number | string;
  scryfall_id?: string | null;
  /** What Card Kingdom sells it for, Near Mint, how many it has, and its page ("mtg/<set>/<card>"): lib/ref-prices.ts. */
  price_retail?: string | number;
  qty_retail?: string | number;
  url?: string;
}

export type Printing = "Normal" | "Foil";
/** [buyer, printing, NM cash buy price in cents, copies wanted] */
export type BuyRow = [BuyerKey, Printing, number, number];
/** data/buylist/sets/<set>.json: card slug -> rows, highest price first. */
export type BuylistFile = Record<string, BuyRow[]>;
/** data/buylist/meta.json */
export interface BuylistMeta {
  /** When the last GOOD read finished (ISO). A failed read never moves it. */
  readAt: string;
  rows: number;
  matched: number;
  refused: Record<string, number>;
}

export const BUY_MIN_CARD_CENTS = 100; // the printing's TCGplayer market price
export const BUY_MIN_CENTS = 25;
export const BUY_BAND_LOW = 0.1; // of the printing's TCGplayer market price
export const BUY_BAND_HIGH = 1.25;
/** A buy price older than this is not shown (the read failed for days): no stale cash offer stays up. */
export const BUY_MAX_AGE_HOURS = 72;

/** printing -> TCGplayer market price in cents, for one card. */
export interface BuyCard {
  set: string;
  slug: string;
  p: Partial<Record<Printing, number>>;
}

export type BuyMatch =
  | { set: string; slug: string; row: BuyRow }
  | { refuse: "not-buying" | "no-scryfall" | "no-tcg-id" | "not-ours" | "finish" | "no-printing" | "cheap-card" | "out-of-band" };

const OTHER_FINISH = /etched|gilded|textured|surge|galaxy|confetti|rainbow|serialized|oil slick|halo|step-and-compleat|ripple/i;

/** The printing of a row in our catalogue's words, or null when the row is a finish TCGplayer files under another id. */
export function ckPrinting(r: Pick<CkRow, "is_foil" | "variation" | "edition" | "name">): Printing | null {
  if (OTHER_FINISH.test(`${r.variation ?? ""} ${r.edition ?? ""} ${r.name}`)) return null;
  return r.is_foil === true || r.is_foil === "true" ? "Foil" : "Normal";
}

export function matchCk(r: CkRow, tcgByScryfall: ReadonlyMap<string, number>, cards: ReadonlyMap<number, BuyCard>): BuyMatch {
  const cents = Math.round(Number(r.price_buy) * 100);
  const qty = Math.floor(Number(r.qty_buying));
  if (!(qty > 0) || !(cents > 0)) return { refuse: "not-buying" };
  if (!r.scryfall_id) return { refuse: "no-scryfall" };
  const id = tcgByScryfall.get(r.scryfall_id);
  if (!id) return { refuse: "no-tcg-id" };
  const card = cards.get(id);
  if (!card) return { refuse: "not-ours" };
  const printing = ckPrinting(r);
  if (!printing) return { refuse: "finish" };
  const market = card.p[printing];
  if (!market || !(market > 0)) return { refuse: "no-printing" };
  if (market < BUY_MIN_CARD_CENTS) return { refuse: "cheap-card" };
  if (cents < BUY_MIN_CENTS || cents < market * BUY_BAND_LOW || cents > market * BUY_BAND_HIGH) return { refuse: "out-of-band" };
  return { set: card.set, slug: card.slug, row: ["ck", printing, cents, qty] };
}

/** Highest price first, one row per buyer and printing (the highest, should a list repeat one). */
export function sortBuyRows(rows: readonly BuyRow[]): BuyRow[] {
  const best = new Map<string, BuyRow>();
  for (const r of rows) {
    const k = `${r[0]}|${r[1]}`;
    const b = best.get(k);
    if (!b || r[2] > b[2]) best.set(k, r);
  }
  return [...best.values()].sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
}

export type Condition = "NM" | "EX" | "VG" | "G";
export const CONDITIONS: readonly Condition[] = ["NM", "EX", "VG", "G"];
export const CONDITION_NAMES: Record<Condition, string> = { NM: "Near Mint", EX: "Excellent", VG: "Very Good", G: "Good" };

/** Card Kingdom's table: share of the NM buy price paid for EX / VG / G (how_to_sell, read 2026-12-21). */
export const CONDITION_TIERS = {
  under15: { EX: 0.8, VG: 0.7, G: 0.5 },
  under25: { EX: 0.85, VG: 0.7, G: 0.5 },
  under100: { EX: 0.85, VG: 0.75, G: 0.65 },
  over100: { EX: 0.9, VG: 0.8, G: 0.7 },
  power: { EX: 0.8, VG: 0.6, G: 0.4 }, // every Alpha / Beta / Unlimited card
  foil: { EX: 0.75, VG: 0.5, G: 0.3 },
} as const;
export const CREDIT_BONUS = 0.3;

const POWER_SETS = /^(limited edition )?(alpha|beta)$|^unlimited( edition)?$/i;

/** Which row of the table applies: foils, then Alpha/Beta/Unlimited, then the NM buy price's tier. */
export function conditionTier(nmCents: number, printing: Printing, setName: string): keyof typeof CONDITION_TIERS {
  if (printing === "Foil") return "foil";
  if (POWER_SETS.test(setName.trim())) return "power";
  if (nmCents < 1500) return "under15";
  if (nmCents < 2500) return "under25";
  if (nmCents < 10000) return "under100";
  return "over100";
}

/** What Card Kingdom pays for one copy in this condition, in cents (cash, before any credit bonus). */
export function conditionCents(nmCents: number, cond: Condition, printing: Printing, setName: string): number {
  if (cond === "NM") return nmCents;
  return Math.floor(nmCents * CONDITION_TIERS[conditionTier(nmCents, printing, setName)][cond]);
}

/**
 * The payout for `copies` copies: cash or store credit (the 30% bonus is on the whole order, so it is applied to the total), minus the
 * seller's own postage. Never below zero, never more copies than Card Kingdom says it is buying.
 */
export function payout(o: { nmCents: number; cond: Condition; printing: Printing; setName: string; copies: number; wanted: number; credit: boolean; postageCents: number }): {
  copies: number;
  grossCents: number;
  netCents: number;
} {
  const copies = Math.max(0, Math.min(Math.floor(o.copies), o.wanted));
  const each = conditionCents(o.nmCents, o.cond, o.printing, o.setName);
  const gross = o.credit ? Math.floor(each * copies * (1 + CREDIT_BONUS)) : each * copies;
  return { copies, grossCents: gross, netCents: Math.max(0, gross - Math.max(0, Math.round(o.postageCents))) };
}

/** True while the last good read is young enough to show. */
export function buylistFresh(readAt: string, now: number = Date.now()): boolean {
  const t = Date.parse(readAt);
  return Number.isFinite(t) && now - t <= BUY_MAX_AGE_HOURS * 3_600_000 && now >= t - 3_600_000;
}

/** Share of the market price a buyer pays, as a whole percent. */
export const payShare = (cents: number, market: number) => Math.round((cents / market) * 100);

/**
 * Splits a JSON array arriving in chunks into its top-level objects, without holding the whole text (Scryfall's bulk file is
 * about half a gigabyte). Feed chunks with push(); each complete object is passed to onObject as text.
 */
export class JsonArraySplitter {
  private depth = 0;
  private inString = false;
  private escaped = false;
  private buf: string[] = [];
  constructor(private readonly onObject: (text: string) => void) {}
  push(chunk: string): void {
    let start = this.depth > 0 ? 0 : -1;
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (ch === "\\") this.escaped = true;
        else if (ch === '"') this.inString = false;
        continue;
      }
      if (ch === '"') {
        if (this.depth > 0) this.inString = true;
      } else if (ch === "{") {
        if (this.depth === 0) start = i;
        this.depth++;
      } else if (ch === "}") {
        this.depth--;
        if (this.depth === 0 && start >= 0) {
          this.buf.push(chunk.slice(start, i + 1));
          this.onObject(this.buf.join(""));
          this.buf = [];
          start = -1;
        }
      }
    }
    if (this.depth > 0 && start >= 0) this.buf.push(chunk.slice(start));
  }
}
