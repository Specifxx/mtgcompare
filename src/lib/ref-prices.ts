// WHAT EACH MARKETPLACE SAYS A CARD COSTS, side by side and each in its OWN currency (owner, 2026-12-25: "like MTGStocks ... TCGplayer,
// they show it in USD ... Cardmarket, they show it in Euro"; DECISIONS.md). A reference table on the card page, never converted.
//
// SOURCES, only the ones that publish a price list we may use:
//   • TCGplayer: the market price the card pages already carry (lib/cards.ts), US$.
//   • Card Kingdom: `price_retail` in the public price list scripts/buylist.ts already downloads once a day, US$, Near Mint, in stock.
//   • Cardmarket: its public price guide file, EUR, the "trend" price. Cardmarket's support team wrote on 2026-09-04 that these files
//     "are publicly available ... You can download the data on demand and use it however you see fit" (TCGEmpire lib/cardmarket.ts).
// NOT HERE, and why: Mana Pool (its price export is public, but its terms forbid storing or distributing site content without its written
// consent), CardTrader (market data "upon request" only), Star City Games (no public price list). Add one only once it says yes.
//
// MATCHING: by id only. Scryfall's bulk file carries each printing's TCGplayer id and Cardmarket id; Card Kingdom's rows carry Scryfall's.
// Two printings that claim one TCGplayer id with different Cardmarket ids give no Cardmarket price. Never by title.
// Pure: no fs, no network; pages and tests import it.
import { ckPrinting, type CkRow } from "./buylist";

export type RefCurrency = "USD" | "EUR";
export type RefFinish = 0 | 1; // 0 normal, 1 foil

/** What Scryfall's bulk file says about one printing (scripts/buylist.ts keeps only these). */
export interface Printing {
  /** TCGplayer product id. */
  t: number;
  /** Cardmarket idProduct, or null. */
  m: number | null;
  /** Sold in this finish: [nonfoil, foil]. */
  f: [boolean, boolean];
  /** An English printing (Scryfall's default file also lists printings that exist in one other language only). */
  en: boolean;
}

/** The fields we read of a row in Cardmarket's price guide file. */
export interface CmGuideRow {
  idProduct: number;
  trend?: number | null;
  "trend-foil"?: number | null;
}

/** One card's prices in minor units of the source's own currency: [normal, foil, link]. */
export type CkRef = [number | null, number | null, string];
export type CmRef = [number | null, number | null, number];
export interface CardRef {
  ck?: CkRef;
  cm?: CmRef;
}
/** data/ref-prices/sets/<set>.json: TCGplayer product id → prices. */
export type RefFile = Record<string, CardRef>;
export interface RefMeta {
  /** When each source was last read well (ISO). A failed read never moves it. */
  ck: string;
  cm: string;
  counts: { ck: number; cm: number };
}

/** A price older than this is not shown: no stale figure stays up when a source stops answering. */
export const REF_MAX_AGE_HOURS = 72;
export function refFresh(readAt: string | undefined, now: number = Date.now()): boolean {
  const t = Date.parse(readAt ?? "");
  return Number.isFinite(t) && now - t <= REF_MAX_AGE_HOURS * 3_600_000 && now >= t - 3_600_000;
}

/** Against TCGplayer's market price for the same finish, a figure further off than this is another product or a typing slip. */
export const REF_BAND_LOW = 0.1;
export const REF_BAND_HIGH = 10;
/** Under this a tenfold gap means nothing (a US$0.03 card sold for US$0.35). */
export const REF_BAND_FROM_CENTS = 200;
export function plausibleRef(cents: number, marketCents: number | null | undefined): boolean {
  if (!(cents > 0)) return false;
  if (!marketCents || Math.max(cents, marketCents) < REF_BAND_FROM_CENTS) return true;
  return cents >= marketCents * REF_BAND_LOW && cents <= marketCents * REF_BAND_HIGH;
}

const CK_PATH = /^mtg\/[a-z0-9-]+\/[a-z0-9-]+$/;

/** Card Kingdom's shelf price of one row, or null: in stock only, a finish TCGplayer files under the same product, with its own page. */
export function ckRetail(r: CkRow, printings: ReadonlyMap<string, Printing>): { t: number; f: RefFinish; cents: number; path: string } | null {
  const cents = Math.round(Number(r.price_retail) * 100);
  if (!(cents > 0) || !(Number(r.qty_retail) > 0) || !r.scryfall_id || !r.url || !CK_PATH.test(r.url)) return null;
  const p = printings.get(r.scryfall_id);
  const finish = ckPrinting(r);
  if (!p || !finish) return null;
  const f: RefFinish = finish === "Foil" ? 1 : 0;
  return p.f[f] ? { t: p.t, f, cents, path: r.url } : null;
}

/** TCGplayer id → Cardmarket product, for English printings; an id two printings claim with different Cardmarket products is left out. */
export function cardmarketIds(printings: Iterable<Printing>): Map<number, { m: number; f: [boolean, boolean] }> {
  const out = new Map<number, { m: number; f: [boolean, boolean] }>();
  const clash = new Set<number>();
  for (const p of printings) {
    if (!p.en || p.m == null) continue;
    const have = out.get(p.t);
    if (have && have.m !== p.m) clash.add(p.t);
    else out.set(p.t, { m: p.m, f: have ? [have.f[0] || p.f[0], have.f[1] || p.f[1]] : p.f });
  }
  for (const t of clash) out.delete(t);
  return out;
}

/** Cardmarket's trend price per finish in euro cents; 0 and null both mean it has none. */
export function cmTrend(row: CmGuideRow, f: [boolean, boolean]): [number | null, number | null] {
  const c = (v: number | null | undefined) => (typeof v === "number" && v > 0 ? Math.round(v * 100) || null : null);
  return [f[0] ? c(row.trend) : null, f[1] ? c(row["trend-foil"]) : null];
}

/** "US$1,234.50" or "€1,234.50": every figure names its currency, whoever is looking. */
export function money(cents: number, currency: RefCurrency): string {
  return `${currency === "EUR" ? "€" : "US$"}${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const cardKingdomUrl = (path: string) => `https://www.cardkingdom.com/${path}`;
/** Cardmarket's product dispatcher: it takes the id alone and lands on the card's own page. */
export const cardmarketUrl = (idProduct: number, game = "Magic") => `https://www.cardmarket.com/en/${game}/Products?idProduct=${idProduct}`;
