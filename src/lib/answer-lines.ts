// The first line under a page's heading: today's answer in one sentence (owner, 2026-12-22, AEO: "we need to focus"). Free ChatGPT
// answers from its own index, which keeps a page's address, its title and about 200 characters from the heading on, and nine in ten of
// those answers open no page at all. So whatever stands here is what an assistant knows of the page. It used to be chatter ("every store
// is picking its own opening price"); now it is what is cheapest, where, on which day, and that we checked.
//
// Every number is one the page already shows. A named store is a store: TCGplayer is a marketplace and is only ever "on TCGplayer".
// Never eBay's or Amazon's price. A page with nothing open says so. Pure (tests/answer-lines.test.ts); drawn by components/AnswerLine.tsx.
import { dayMonthYear, money, plural } from "./format";
import type { RegionInfo } from "./regions";
import { PRODUCT_TYPES } from "./sealed-title";

type R = Pick<RegionInfo, "inName" | "adjective" | "market">;
type Day = Date | string | null | undefined;

/** A piece of the line: words, a price (drawn in ink) or the day the prices were read. */
export type Part = string | { price: string } | { date: string };
export const partsText = (parts: readonly Part[]): string => parts.map((p) => (typeof p === "string" ? p : "price" in p ? p.price : p.date)).join("");

const ASKED_FOR = ["Play Booster Box", "Collector Booster Box", "Bundle", "Commander Deck"];
const rank = (label: string): number => {
  const asked = ASKED_FOR.indexOf(label);
  if (asked >= 0) return asked;
  const i = PRODUCT_TYPES.findIndex((t) => t.label === label);
  return ASKED_FOR.length + (i < 0 ? PRODUCT_TYPES.length : i);
};

/** What people ask for first, the cheapest of each type: a Play or Collector booster box, a bundle, a deck, then the site's own type order. */
export function askedFirst<T extends { productType: string; cents: number }>(rows: readonly T[], n = 2): T[] {
  const best = new Map<string, T>();
  for (const x of rows) {
    const b = best.get(x.productType);
    if (!b || x.cents < b.cents) best.set(x.productType, x);
  }
  return [...best.values()].sort((a, b) => rank(a.productType) - rank(b.productType) || a.cents - b.cents).slice(0, n);
}

const onDay = (checked: Day): Part[] => {
  const date = checked ? dayMonthYear(checked) : "";
  return date ? [" on ", { date }] : [" today"];
};
const list = (items: Part[][]): Part[] => items.flatMap((x, i) => (i ? [", ", ...x] : x));
/** The full stop after a shop's name, unless the name ends in its own ("Geek & Co."). */
const stopAfter = (store: string): string => (store.endsWith(".") ? "" : ".");

/** "3 stores", or "on TCGplayer" when only the marketplace has it. */
const who = (stores: number): string => (stores > 0 ? plural(stores, "store") : "on TCGplayer");
const atWho = (stores: number): string => (stores > 0 ? `at ${plural(stores, "store")}` : "on TCGplayer");

/** /<region>/preorders/<set>: the cheapest open store pre-orders, each with the store that has it. */
export function preorderAnswer(setName: string, r: R, open: readonly { productType: string; cents: number; store: string }[], checked: Day): Part[] {
  const top = askedFirst(open);
  if (!top.length) return [`No ${r.adjective} store we check was taking ${setName} pre-orders`, ...onDay(checked), "."];
  return [`Cheapest ${setName} pre-orders in ${r.inName}`, ...onDay(checked), ": ", ...list(top.map((x) => [`${x.productType} `, { price: money(x.cents, r.market) }, ` at ${x.store}`])), stopAfter(top[top.length - 1].store)];
}

/**
 * Both home pages and All sealed, which cover everything: the box most shoppers here want (lib/home-line.ts), at the cheapest store that
 * has it, on the day we read that price. "in US stores", never "in the US": a TCGplayer seller may ask less, and is not a store.
 */
export function wantedAnswer(r: R, x: { name: string; cents: number; store: string; seen: Day } | null): Part[] {
  if (!x) return [];
  return [`Cheapest ${x.name} in ${r.adjective} stores`, ...onDay(x.seen), ": ", { price: money(x.cents, r.market) }, ` at ${x.store}${stopAfter(x.store)}`];
}

/** A product and how far its cheapest price is under the median of the stores that have it. */
export interface DealFact {
  name: string;
  cents: number;
  pct: number;
}

/** /<region>/deals and the sale pages: the deals most people want (deals.ts topDeals), never the widest gap, which is the likeliest wrong listing. */
export function dealsAnswer(r: R, top: readonly DealFact[], checked: Day): Part[] {
  if (!top.length) return [];
  return [
    `Top ${top.length === 1 ? "deal" : "deals"} in ${r.inName}`,
    ...onDay(checked),
    ": ",
    ...list(top.map((x, i) => [`${x.name} `, { price: money(x.cents, r.market) }, ` (${x.pct}% under${i ? "" : " the store median"})`])),
    ".",
  ];
}

/** What a hub's line needs of a product card. */
export interface AnswerCard {
  name: string;
  productType: string;
  lowestPriceCents: number | null;
  inStockStores: number;
  marketplaceOpen: boolean;
}
const isOpen = (p: AnswerCard) => p.lowestPriceCents != null && (p.inStockStores > 0 || p.marketplaceOpen);

/** /<region>/sets/<set>: the cheapest Play and Collector booster box (or what the set has), and how many stores have each. */
export function setAnswer(setName: string, r: R, products: readonly AnswerCard[], pre: boolean, checked: Day): Part[] {
  const top = askedFirst(products.filter(isOpen).map((p) => ({ productType: p.productType, cents: p.lowestPriceCents as number, stores: p.inStockStores })));
  if (!top.length) return [`Every ${setName} product we track was sold out in ${r.inName}`, ...onDay(checked), "."];
  return [
    `Cheapest ${setName} ${pre ? "pre-orders" : "prices"} in ${r.inName}`,
    ...onDay(checked),
    ": ",
    ...list(top.map((x) => [`${x.productType} `, { price: money(x.cents, r.market) }, ` (${who(x.stores)})`])),
    ".",
  ];
}

/** /<region>/back-in-stock: the newest return, then how many came back in the window (`more`: the list was cut at its limit). */
export function restockAnswer(r: R, items: readonly { card: AnswerCard; day: string }[], days: number, more: boolean): Part[] {
  const first = items[0];
  if (!first) return [`Nothing came back into stock in ${r.inName} in the last ${days} days.`];
  return [
    `Newest restock in ${r.inName}: ${first.card.name}, `,
    { price: money(first.card.lowestPriceCents, r.market) },
    ` ${atWho(first.card.inStockStores)}, back on `,
    { date: dayMonthYear(first.day) },
    items.length > 1 ? `. ${items.length}${more ? "+" : ""} products came back in the last ${days} days.` : ".",
  ];
}

/** /<region>/price-moves and /<region>/hot-100 (`first` "up", a chart of rises): the week's biggest fall and biggest rise, each from and to. */
export function movesAnswer(r: R, down: { name: string; before: number; after: number; pct: number } | null, up: { name: string; before: number; after: number; pct: number } | null, day: Day, first: "down" | "up" = "down"): Part[] {
  const move = (label: string, m: { name: string; before: number; after: number; pct: number }): Part[] => [
    `${label}: ${m.name}, ${money(m.before, r.market)} to `,
    { price: money(m.after, r.market) },
    ` (${m.pct > 0 ? "+" : "−"}${Math.abs(m.pct)}%).`,
  ];
  if (!down && !up) return [];
  const week: Part[] = day ? [`In ${r.inName}, week to `, { date: dayMonthYear(day) }, ". "] : [`In ${r.inName} this week. `];
  const fall = down ? move("Biggest fall", down) : [];
  const rise = up ? move("Biggest rise", up) : [];
  return [...week, ...(first === "up" ? rise : fall), ...(down && up ? [" "] : []), ...(first === "up" ? fall : rise)];
}
