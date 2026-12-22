// The eBay row of a product's price table (components/OfferTable.tsx, EbayStrip.tsx OfferRowsWithEbay): which listing it shows, and the
// note under the table. Pure, shared by the server table and the browser.
//
// The owner's calls (2026-10-11): MTG Compare compares WEBSITES, and eBay is one of them, so the product's cheapest eBay listing is a row of
// the store table with eBay's blue button, labelled "Ad" (since 2026-10-26 pinned FIRST, TCGplayer second, then the stores cheapest
// first, each row in the store rows' layout: the owner's call, EbayStrip.tsx OfferRowsWithEbay); and when
// it is a new listing cheaper than every one of those stores (and the product is not a pre-order) it COUNTS AS THE CHEAPEST PRICE: the "Best price" badge in the table, and the product
// page's best-price card (components/BestPriceCard.tsx). It is never counted in "Prices at N stores" or the median, and never in JSON-LD,
// meta, OG, the sitemap or the "from" prices elsewhere (server-rendered and cached for a day: an eBay price there would outlive its age
// bound). eBay's API License Agreement asks that eBay content not be "co-mingled or combined with non-eBay Content" (8.1(b)(2)) and that
// nothing be derived from it (8.1(d)): the owner chose this knowing that (DEPLOY.md, "eBay's rules, and how each is met").

import { folds, TOP_STORES } from "./row-filter";
import { TCGPLAYER_KEY } from "./affiliate";
import type { TypeKey } from "./sealed-title";

export interface PriceFloor {
  /** In major units ("12.40"), the eBay listing's own currency. */
  value: number;
  currency: string;
  /** In major units: the most an eBay listing may ask and still be shown (EBAY_MOST_OF_REFERENCE). Absent: no limit. */
  max?: number;
  /**
   * In cents: the lowest eBay price that may be called the BEST price (75% of the in-stock stores' median). A listing further under the
   * median is still shown in its row, at its price, but is never "Best price", the best-price card or a "% below the median" claim: a
   * real deal that far under every store is rare, a different product (a 120-pack case on a 180-pack case's page) is not (visitor
   * feedback 2026-11-07). Absent: no check (fewer than two stores in stock).
   */
  bestMinCents?: number;
}

/** How far under the stores' median an eBay listing may be and still be the best price. */
export const EBAY_BEST_MIN_OF_MEDIAN = 0.75;

/**
 * The lowest share of the cheapest store price an eBay listing may ask and still be shown. 40%: cheaper is a part or a single. With
 * EBAY_FLOOR_STORES or more stores in stock the store price is a firm reference and the bar is 60% (2026-12-22: a US$200 "Destined
 * Rivals Booster Box" led a page whose cheapest of 62 stores asked US$359.99): that far under every store, it is a half box, another
 * product or a listing too good to be true, and the next listing up takes the row.
 */
export const EBAY_FLOOR_OF_LOWEST = 0.4;
export const EBAY_FLOOR_OF_LOWEST_FIRM = 0.6;
export const EBAY_FLOOR_STORES = 3;

/**
 * A dear product (its cheapest store asks 100 or more of the page's currency) with EBAY_FLOOR_STORES stores in stock: the bar is 70% of the
 * cheapest store or of TCGplayer's market price, whichever is lower, so a box that sells for less on TCGplayer than in the page's own shops
 * keeps its real eBay listings. From DexCompare (2026-12-22).
 */
export const EBAY_FLOOR_DEAR = 0.7;
export const EBAY_DEAR_CENTS = 10_000;

/**
 * The most an eBay listing may ask: three times the cheapest store price or TCGplayer's market price, whichever is higher. With no store in
 * stock and no TCGplayer price the reference is only a store's last price, so the bar is ten times. 2026-12-22: past that the first row was the
 * box on one pack's page (US$275 for "MARCH OF THE MACHINE SET Booster" where eight stores sell the pack from US$9.86), a shop's display of
 * fifteen prerelease packs, or the product at several times its price.
 */
export const EBAY_MOST_OF_REFERENCE = 3;
export const EBAY_MOST_OF_LAST_PRICE = 10;

/**
 * The eBay row's price band: the floor (a share of the cheapest store price, above), the most it may ask, and the best-price bar under the
 * median. `tcgCents`: TCGplayer's market price in the page's currency (lib/tcg-market.ts tcgMarketCents), when known: a yardstick here,
 * never shown.
 */
export function ebayFloorFor(cheapestCents: number | null, currency: string, medianCents: number | null | undefined, inStockStores: number, tcgCents: number | null = null): PriceFloor | null {
  if (cheapestCents == null) return null;
  const firm = inStockStores >= EBAY_FLOOR_STORES;
  let least = cheapestCents * (firm ? EBAY_FLOOR_OF_LOWEST_FIRM : EBAY_FLOOR_OF_LOWEST);
  if (firm && tcgCents && cheapestCents >= EBAY_DEAR_CENTS) least = Math.max(least, Math.min(cheapestCents, tcgCents) * EBAY_FLOOR_DEAR);
  const most = inStockStores > 0 || tcgCents ? Math.max(cheapestCents, tcgCents ?? 0) * EBAY_MOST_OF_REFERENCE : cheapestCents * EBAY_MOST_OF_LAST_PRICE;
  const floor: PriceFloor = { value: least / 100, currency, max: most / 100 };
  if (medianCents && medianCents > 0 && inStockStores >= 2) floor.bestMinCents = Math.round(medianCents * EBAY_BEST_MIN_OF_MEDIAN);
  return floor;
}

/**
 * An eBay listing is an advert, so it is never the "Best price" (Fiverr first-time-shopper review, 2026-11-17, finding F1: a green
 * "Best price" badge on an eBay ad at $320 under a "Cheapest price" headline of $359.99 made the two contradict). The headline, the
 * badge, the best-price card and the sticky bar all name the cheapest STORE; the listing stays at the top as a labelled ad with its real
 * price. Reverses the owner's 2026-10-11 call ("eBay's price counts as the cheapest if it is the cheapest"); set true to roll back.
 */
export const EBAY_CAN_BE_BEST = true;

/** May an eBay price (cents, the stores' currency) be called the best price under this floor? */
export function ebayMayBeBest(cents: number, floor: PriceFloor | null): boolean {
  return !floor?.bestMinCents || cents >= floor.bestMinCents;
}

/** A listing's price in cents, or null when it is not a positive number. */
export function listingCents(value: string): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

/**
 * The listing's DELIVERED price in cents (owner, 2026-12-02: the best price is decided on delivered totals, not item prices — a
 * cheap item with A$30 postage is not the cheapest listing to buy): item + postage when eBay states it in the same currency (0 when
 * free), else the item price. A listing with no shipping stated compares at its item price: its postage is unknown, not free.
 * Null when the price is not a number.
 */
export function listingDeliveredCents(item: { price: { value: string; currency: string }; ship?: { free?: boolean; value?: string; currency?: string } }): number | null {
  const cents = listingCents(item.price.value);
  if (cents == null) return null;
  if (item.ship?.free) return cents;
  if (item.ship?.value && item.ship.currency === item.price.currency) {
    const sh = Number(item.ship.value);
    return Number.isFinite(sh) && sh >= 0 ? cents + Math.round(sh * 100) : cents;
  }
  return cents;
}

/**
 * The price two rows are compared on in the table's current ranking. "price": the item price. "total": item + cheapest measured
 * shipping, unknown shipping counting as no postage added — the same rule rankRows applies when it orders the stores (an unknown-shipping
 * store ranks after the known ones, so the comparison only ever favours a store whose postage was actually measured).
 */
export function deliveredTotalCents(cents: number, shipMinCents: number | null | undefined, mode: "price" | "total"): number {
  return mode === "total" ? cents + (shipMinCents ?? 0) : cents;
}

// "36 Packs", "30-Pack", "9 Play Boosters", "2 x Booster Packs", "36pk", "12 Boosters", "30er Display", "pack of 30": a pack count the
// title states. Not a bare "N Booster" (a Collector Booster's "1 Booster" is no count).
const STATED_PACKS = /\b(\d{1,3})\s*(?:-\s*)?(?:x\s*)?(?:(?:play|draft|set|collector|jumpstart)\s+)?(?:booster\s*)?(?:packs?|pk|packungen|boosters)\b|\b(\d{1,3})er\b|\bpack\s+of\s+(\d{1,3})\b/gi;
// A display's card count is NOT read for Magic: a pack holds 14 (Play), 15 (Draft, Collector) or 12 (Set) cards, so "420 Cards" names no
// pack count reliably. Kept (always empty) for the callers that ask.

/** The pack counts a listing's title states outright ("Booster Box 18 Packs" → [18]); empty when it states none. */
export function statedPacks(title: string): number[] {
  return [...title.matchAll(STATED_PACKS)].map((m) => Number(m[1] ?? m[2] ?? m[3])).filter((n) => n > 0);
}

/** A display size a box's card count gives ("180 Cards" → [18]). */
export function displayPacksFromCards(title: string): number[] {
  void title;
  return [];
}

/**
 * A listing that states a pack count, none of them the product's (lib/packs.ts): another product. "Duskmourn Draft Booster Box 24 Packs"
 * is a 24-pack display, not the 36-pack box, and lowest price first would rank it above every store. No pack count known, or none
 * stated: no opinion.
 */
export function wrongPackCount(title: string, packs: number | null | undefined): boolean {
  if (!packs) return false;
  const stated = [...statedPacks(title), ...(packs >= 18 ? displayPacksFromCards(title) : [])];
  return stated.length > 0 && !stated.includes(packs);
}

// Products of several units: their listings state ONE unit's packs ("Booster Box Case 6 Boxes 36 Packs Each", "Commander Deck Set: 4 Decks + 4 Collector
// Booster Samples"), which is no reason to doubt them.
const SEVERAL_UNITS: ReadonlySet<TypeKey> = new Set(["play-booster-box-case", "collector-booster-box-case", "bundle-case", "commander-deck-set"]);

/** The pack count the eBay row checks listings against: the product's (lib/packs.ts), or null for a product of several units. */
export function rowPacks(type: TypeKey | null | undefined, packs: number | null): number | null {
  return type && !SEVERAL_UNITS.has(type) ? packs : null;
}

/**
 * The listing the table shows for eBay: the lowest-priced of the product's OWN feed (never its type's or generic listings), skipping one
 * under `floor` (ebayFloorFor: 40 or 60% of the cheapest store price, when the stores price in the eBay site's currency: that cheap, it is a part of the
 * product or a single card, not the product) and one whose title states another pack count than the product's `packs`. Ties keep the
 * feed's order (lowest price first, as stored).
 */
export function pickListing<T extends { title?: string; price: { value: string; currency: string }; ship?: { free?: boolean; value?: string; currency?: string } }>(items: readonly T[], floor: PriceFloor | null, packs: number | null = null): T | null {
  let pick: T | null = null;
  let low = Infinity;
  for (const it of items) {
    const n = Number(it.price.value);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (floor && it.price.currency === floor.currency && (n < floor.value || (floor.max != null && n > floor.max))) continue;
    if (wrongPackCount(it.title ?? "", packs)) continue;
    // The cheapest DELIVERED (item + postage, when eBay states it in the same currency): a cheap item with A$30 postage is not the
    // cheapest listing to buy (visitor feedback 2026-10-31).
    const sh = it.ship && !it.ship.free && it.ship.value && it.ship.currency === it.price.currency ? Number(it.ship.value) : 0;
    const total = n + (Number.isFinite(sh) ? sh : 0);
    if (total < low) {
      pick = it;
      low = total;
    }
  }
  return pick;
}

/** NZ and SG are served the AU and US sites' listings: whose they are, and that delivery is not shown. True of a listing and a search alike. */
export const SHARED_SITE_NOTE: Readonly<Record<string, string>> = {
  nz: " The eBay row uses eBay Australia (the eBay New Zealand buyers use): its prices are in A$, so never compared with the stores', and a listing's delivery to New Zealand is not shown, so check it on eBay.",
  sg: " The eBay row uses eBay US (the eBay Singapore buyers use): its prices are in US$, so never compared with the stores', and a listing's delivery to Singapore is not shown, so check it on eBay.",
};

/** The sentence under the table about its eBay row: static (server-rendered), so it reads the same whichever state the row is in. */
export function ebayRowNote(region: string): string {
  return (
    " The eBay row, first in the table, is an ad: the lowest-priced eBay listing we have for this product, or an eBay search when there is none" +
    // NZ and SG: A$/US$ listings, never compared, never the best price
    (SHARED_SITE_NOTE[region] ? "." : "; when it is a new listing cheaper than every store, it is the best price.") +
    " Listings are imported from eBay on a schedule (how long ago is on the row) and priced before shipping, so a price or its availability may have changed: eBay's page is final." +
    " Its link is an eBay Partner Network affiliate link: we may earn a commission, at no extra cost to you." +
    (SHARED_SITE_NOTE[region] ?? "")
  );
}

// ─── The table's visible rows and its two collapsed groups ─────────────────────
// A product with 30 offers was a 30-row table (4,700 px on a phone) that buried everything under it. The table now shows the first
// VISIBLE_ROWS rows of the table (the pinned eBay and TCGplayer rows included) and collapses the rest into two server-rendered <details>:
// the other open rows ("Show 12 more in-stock stores"), then the sold-out and not-checked ones. Every store link stays in the HTML.
//
// The split happens AFTER ranking, so the eBay listing keeps its honest place: when it arrives in the browser and ranks into the first
// eight, the eighth store row moves into the first group, and the visible part keeps its height (every row is the same height).

/**
 * Rows past this place in the server's (price) order are drawn lean: store, stock, price, button (site review X1, 2026-11-10; OfferTable
 * offerRowsData sets `lean`, OfferRows.tsx LeanRow draws it). Here, not in OfferRows.tsx: a server module importing a value from a
 * "use client" module gets a client reference, not the number.
 */
export const FULL_ROWS = 20;

/**
 * Rows shown before the collapsed groups: ALL of them (owner, 2026-10-24: "I want it to be all there visible" — a price hidden behind
 * "Show 12 more" read as not in stock). The groups only appear if this is ever lowered again.
 */
export const VISIBLE_ROWS = 1000;
/** The eBay row's key among the store rows (OfferRowsWithEbay). */
export const EBAY_ROW_KEY = "ebay";

/** The ranked rows split into the visible ones, the hidden open ones and the hidden sold-out / not-checked ones (order kept). */
export function splitRows<T extends { open: boolean }>(rows: readonly T[], visible = VISIBLE_ROWS): { shown: T[]; moreOpen: T[]; moreClosed: T[] } {
  const rest = rows.slice(visible);
  return { shown: rows.slice(0, visible), moreOpen: rest.filter((r) => r.open), moreClosed: rest.filter((r) => !r.open) };
}

/**
 * The table's shape from counts alone (the page's ad plan): `rows` store rows (TCGplayer included), `openRows` of them open, plus the eBay
 * row (open: it sits among, or straight after, the open rows). The same whichever place the eBay row takes, so it holds in the server HTML
 * and after the listing arrives.
 */
export function tableShape(rows: number, openRows: number, ebay = true): { visible: number; moreOpen: number; moreClosed: number; summaries: number } {
  const total = rows + (ebay ? 1 : 0);
  // The product page's long table (lib/row-filter.ts, 2026-12-09): the eBay and TCGplayer rows, the cheapest TOP_STORES open stores, then
  // the tools bar and the fold line (two "summaries" for the ad plan). `rows` counts TCGplayer's pinned row among the stores here.
  if (ebay && folds(rows)) {
    const openN = Math.min(rows, openRows);
    const visible = Math.min(total, 2 + Math.min(Math.max(openN - 1, 0), TOP_STORES));
    return { visible, moreOpen: Math.max(0, openN + 1 - visible), moreClosed: Math.max(0, rows - openN), summaries: 2 };
  }
  const open = Math.min(rows, openRows) + (ebay ? 1 : 0);
  const visible = Math.min(total, VISIBLE_ROWS);
  const moreOpen = Math.max(0, open - VISIBLE_ROWS);
  const moreClosed = total - visible - moreOpen;
  return { visible, moreOpen, moreClosed, summaries: (moreOpen > 0 ? 1 : 0) + (moreClosed > 0 ? 1 : 0) };
}

/**
 * The first group's summary: "Show 12 more in-stock stores" (TCGplayer among them: "offers", a marketplace is not a store); the eBay row,
 * when it is in the group, is not counted (it is not a store either). Only the eBay row: "Show eBay too".
 */
export function moreOpenLabel(rows: readonly { key: string }[], preorder = false): string {
  const offers = rows.filter((r) => r.key !== EBAY_ROW_KEY);
  if (!offers.length) return "Show eBay too";
  const noun = offers.some((r) => r.key === TCGPLAYER_KEY) ? "offer" : "store";
  return `Show ${offers.length} more ${preorder ? "pre-order" : "in-stock"} ${noun}${offers.length === 1 ? "" : "s"}`;
}

/** The second group's summary: "9 stores sold out or not checked" ("9 more …" when some are already among the visible rows). */
export function moreClosedLabel(count: number, more: boolean): string {
  return `${count} ${more ? "more " : ""}${count === 1 ? "store" : "stores"} sold out or not checked`;
}

/** The table's one-line footer, under the rows: how it is ranked, and that the eBay row is an ad. The long version is ebayRowNote. */
export function tableFooter(ebay: boolean): { ranked: string; noPay: string; ad: string } {
  return ebay
    ? { ranked: "eBay, TCGplayer and Amazon first, then the stores, cheapest first.", noPay: "No store pays to rank.", ad: "The eBay row is an ad." }
    : { ranked: "Cheapest first.", noPay: "No store pays to rank.", ad: "" };
}
