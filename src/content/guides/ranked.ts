// The ranked guide (2026-12-23): "Best MTG Booster Boxes to Buy Right Now". What "best" means is one rule, said on the page: the price
// per pack, among the boxes that several of the country's stores really have. A Play Booster and a Collector Booster are different
// packs, so each kind of box has its own list and is never measured against the other. Nobody pays for a place and nothing here is an
// opinion, so the same prices always give the same lists. The picks beside them answer what people buy a box for (Magic's own worlds or
// someone else's, the premium packs, an older set, the next release), each by a rule of its own, and never the same box twice.
//
// DexCompare has the same guide (apps/dexcompare-sealed/src/content/guides/ranked.ts); port fixes by hand.
// Pure: no database, no React, so the loader (data.ts) can ask it which boxes need a closer look. tests/ranked-guide.test.ts.
import type { BestFact } from "../../lib/answer-lines";
import type { ProductCardData } from "../../lib/data";
import { pctOf } from "../../lib/format";
import { packsForLabel } from "../../lib/packs";
import { SET_BY_CODE, type MtgSet } from "../../lib/sets";

export const PLAY = "Play Booster Box";
export const COLLECTOR = "Collector Booster Box";
export const DRAFT = "Draft Booster Box";
export const RANKED_TYPES = [PLAY, COLLECTOR, DRAFT] as const;

/** A box is ranked when this many of the country's stores have it in stock: one shop's odd price can't top the list. */
export const MIN_STORES = 5;
/** Where fewer than ENOUGH boxes of a kind reach that, three stores do. */
export const FEW_STORES = 3;
export const ENOUGH = 8;
/**
 * A price under this share of what the middle store asks counts only when a second seller asks about the same (within BACKED of it).
 * Alone, it is more often a wrong listing (another box, an opened one, a price nobody honours) than a bargain, and a page called "best"
 * must not send anyone to it. With a second seller beside it, it is a real price: on 23 Dec 2026 Europe's three cheapest boxes were 63%
 * to 67% of their middle store's, each with a second store within 6%.
 */
export const SOUND = 2 / 3;
export const BACKED = 1.1;
/** The tables' lengths, and how many of the first are told one by one. */
export const TOP = 10;
export const TOP_COLLECTOR = 6;
export const TOLD = 5;
/** "Under its typical price" as a pick: 8% or more, one of the first table's ten, and at least three quarters of today's middle store: this
 *  pick looks for low prices, so it is the likeliest to find a wrong one. */
const UNDER_PCT = 8;
const SANE = 0.75;
/** The table of prices far from typical starts here. */
const OFF_PCT = 5;
/** Sets whose boosters hold far fewer cards than the others', so their price per pack is no measure beside the rest: March of the Machine:
 *  The Aftermath (a Collector Booster of six cards, Wizards' "Collecting March of the Machine: The Aftermath") and Assassin's Creed (ten). */
export const SMALL_PACKS: ReadonlySet<string> = new Set(["mat", "acr"]);

const UNIVERSES_BEYOND = "Universes Beyond";
/** From another world than Magic's own (Marvel, Star Trek, Middle-earth…). */
export const isBeyond = (s: Pick<MtgSet, "series">): boolean => s.series === UNIVERSES_BEYOND;

/** A card worth naming: its name with the version's words, its market price in US cents (lib/cards.ts readTop). */
export interface TopCard {
  n: string;
  v: number;
}

/** What the ranking reads: the guide's own data (data.ts GuideData), or a test's. */
export interface RankedInput {
  cards?: readonly ProductCardData[];
  today: string;
  typical?: Readonly<Record<string, number>>;
  cheapestAt?: Readonly<Record<string, { store: string; cents: number }>>;
  /** Per slug, for the boxes far under their middle store's price (lowSlugs): what the second-cheapest seller asks. */
  second?: Readonly<Record<string, number>>;
  topCards?: Readonly<Record<string, readonly TopCard[]>>;
}

export interface RankedRow {
  p: ProductCardData;
  set: MtgSet;
  cents: number;
  packs: number;
  /** Cents per pack, not rounded: two boxes that print the same per-pack price are still told apart. */
  each: number;
  preorder: boolean;
}

/** Cheapest per pack first; a tie goes to the box more stores have. */
const byPack = (a: RankedRow, b: RankedRow) => a.each - b.each || b.p.inStockStores - a.p.inStockStores || a.p.slug.localeCompare(b.p.slug);

/** The open products of one type whose set and pack count we know, cheapest per pack first. */
export function rankedRows(cards: readonly ProductCardData[], label: string, today: string): RankedRow[] {
  const out: RankedRow[] = [];
  for (const p of cards) {
    const set = p.productType === label && p.setCode ? SET_BY_CODE.get(p.setCode) : undefined;
    const packs = set && !SMALL_PACKS.has(set.code) ? packsForLabel(label, set.code, p.name) : null;
    if (!set || !packs || !p.lowestPriceCents) continue;
    out.push({ p, set, cents: p.lowestPriceCents, packs, each: p.lowestPriceCents / packs, preorder: set.releaseDate > today });
  }
  return out.sort(byPack);
}

const isLow = (x: RankedRow): boolean => x.p.medianOpenCents != null && x.cents < x.p.medianOpenCents * SOUND;

/** The boxes whose lowest price needs a second seller beside it before it counts: the loader reads who else sells them (at most `n`). */
export function lowSlugs(d: RankedInput, n = 12): string[] {
  return RANKED_TYPES.flatMap((t) => rankedRows(d.cards ?? [], t, d.today).filter((x) => isLow(x) && x.p.inStockStores >= (x.preorder ? 1 : FEW_STORES)))
    .sort((a, b) => b.p.inStockStores - a.p.inStockStores || byPack(a, b))
    .slice(0, n)
    .map((x) => x.p.slug);
}

/** What the second seller asks, from a product's open offers: the lowest price of another store (or TCGplayer) than the cheapest one. */
export function secondPrice(open: readonly { store: string; priceCents: number }[]): number | null {
  const bySeller = new Map<string, number>();
  for (const o of open) bySeller.set(o.store, Math.min(o.priceCents, bySeller.get(o.store) ?? Infinity));
  return [...bySeller.values()].sort((a, b) => a - b)[1] ?? null;
}

export interface Ranking {
  /** How many stores a box needs to be on this list here today. */
  need: number;
  /** The released boxes that many stores have, cheapest per pack first. */
  rows: RankedRow[];
}

export type PickKey = "best" | "other" | "newest" | "collector" | "older" | "under" | "preorder";
export interface RankedPick {
  key: PickKey;
  x: RankedRow;
}

export interface RankedPlan {
  play: Ranking;
  collector: Ranking;
  /** Older sets' Draft Booster boxes: Play Boosters replaced them in February 2024. */
  draft: Ranking;
  /** Play Booster boxes of sets still to be released: the next set first, cheapest first within it. */
  preorders: RankedRow[];
  picks: RankedPick[];
}

/** Today's rankings in one country, and the picks made from them. */
export function rankedPlan(d: RankedInput): RankedPlan {
  const sound = (label: string) => rankedRows(d.cards ?? [], label, d.today).filter((x) => !isLow(x) || (d.second?.[x.p.slug] ?? Infinity) <= x.cents * BACKED);
  const ranked = (label: string): Ranking => {
    const released = sound(label).filter((x) => !x.preorder);
    const inStores = (n: number) => released.filter((x) => x.p.inStockStores >= n);
    const need = inStores(MIN_STORES).length >= ENOUGH ? MIN_STORES : FEW_STORES;
    return { need, rows: inStores(need) };
  };
  const plan = {
    play: ranked(PLAY),
    collector: ranked(COLLECTOR),
    draft: ranked(DRAFT),
    preorders: sound(PLAY)
      .filter((x) => x.preorder && x.p.inStockStores > 0)
      .sort((a, b) => a.set.releaseDate.localeCompare(b.set.releaseDate) || byPack(a, b)),
  };
  return { ...plan, picks: pick(plan, d) };
}

function pick({ play, collector, draft, preorders }: Omit<RankedPlan, "picks">, d: RankedInput): RankedPick[] {
  const picks: RankedPick[] = [];
  const has = (x: RankedRow) => picks.some((k) => k.x === x);
  const add = (key: PickKey, x: RankedRow | null | undefined) => {
    if (x && !has(x)) picks.push({ key, x });
  };
  const [best] = play.rows;
  add("best", best);
  add("other", best && play.rows.find((x) => isBeyond(x.set) !== isBeyond(best.set)));
  add("newest", newestOf(play.rows));
  add("collector", collector.rows[0]);
  add("older", draft.rows[0]);
  // The first table's box furthest under its own typical price, of those not picked yet.
  let under: { x: RankedRow; pct: number } | null = null;
  for (const x of play.rows.slice(0, TOP)) {
    const pct = pctOf(x.cents, d.typical?.[x.p.slug]);
    const middle = x.p.medianOpenCents;
    if (has(x) || pct == null || pct > -UNDER_PCT || middle == null || x.cents < middle * SANE) continue;
    if (!under || pct < under.pct) under = { x, pct };
  }
  add("under", under?.x);
  add("preorder", preorders[0]);
  return picks;
}

export const newestOf = (rows: readonly RankedRow[]): RankedRow | undefined => [...rows].sort((a, b) => b.set.releaseDate.localeCompare(a.set.releaseDate) || byPack(a, b))[0];

/** The products a page names a store for: every pick and the boxes told one by one. */
export function namedSlugs(plan: RankedPlan): string[] {
  return [...new Set([...plan.picks.map((k) => k.x), ...plan.play.rows.slice(0, TOLD)].map((x) => x.p.slug))];
}

/** Whose price a box's lowest one is: the cheapest store by name, or TCGplayer (US) when it asks less than every store. */
export interface Seller {
  store: { name: string; cents: number } | null;
  tcgplayer: boolean;
}

/**
 * Known only from the store rows the loader read (cheapestAt). When they do not explain the lowest price (a row that went stale between
 * two reads), nobody is named: a price without a name is true, a price at the wrong shop is not.
 */
export function sellerOf(x: RankedRow, d: RankedInput, market: string): Seller {
  const at = d.cheapestAt?.[x.p.slug];
  const store = at ? { name: at.store, cents: at.cents } : null;
  if (store && store.cents <= x.cents) return { store, tcgplayer: false };
  if (store && market === "US" && x.p.marketplaceOpen) return { store, tcgplayer: true };
  return { store: null, tcgplayer: false };
}

/** A box as the answer under the page's heading tells it (lib/answer-lines.ts bestAnswer). */
export const bestFact = (x: RankedRow, d: RankedInput, market: string): BestFact => ({
  name: x.set.name,
  cents: x.cents,
  perPack: Math.round(x.each),
  stores: x.p.inStockStores,
  ...sellerOf(x, d, market),
});

export interface OffTypical {
  x: RankedRow;
  typical: number;
  /** Today against it, in whole percent: negative is under. */
  pct: number;
}

/** The ranked boxes of both kinds whose price today is well under or over their own 30-day typical price, the furthest under first. */
export function offTypical(plan: RankedPlan, d: RankedInput, each = 4): OffTypical[] {
  const all: OffTypical[] = [];
  for (const x of [...plan.play.rows, ...plan.collector.rows]) {
    const typical = d.typical?.[x.p.slug];
    const pct = pctOf(x.cents, typical);
    if (typical && pct != null && Math.abs(pct) >= OFF_PCT) all.push({ x, typical, pct });
  }
  all.sort((a, b) => a.pct - b.pct || a.x.p.slug.localeCompare(b.x.p.slug));
  return [...all.filter((o) => o.pct < 0).slice(0, each), ...all.filter((o) => o.pct > 0).slice(-each)];
}

/** "Captain Jean-Luc Picard (Showcase) (Surge Foil)" and "Doctor Doom (Borderless) (0394)" as people read them: one bracket, no number. */
export function cardName(n: string): string {
  const versions = [...n.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim()).filter((v) => v && !/^\d+$/.test(v));
  const name = n.replace(/\s*\([^)]*\)/g, "").trim();
  return versions.length ? `${name} (${versions.join(", ")})` : name;
}

/** A set's dearest cards, each card once (its dearest version), dearest first. */
export function dearest(d: RankedInput, set: Pick<MtgSet, "code">, n: number): { name: string; cents: number }[] {
  const seen = new Set<string>();
  const out: { name: string; cents: number }[] = [];
  for (const c of d.topCards?.[set.code] ?? []) {
    const card = c.n.replace(/\s*\([^)]*\)/g, "").trim();
    if (!card || seen.has(card)) continue;
    seen.add(card);
    out.push({ name: cardName(c.n), cents: c.v });
  }
  return out.slice(0, n);
}
