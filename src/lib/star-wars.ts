// THE MTG x STAR WARS HUB (/<region>/star-wars, 2026-12-14; Bill approved the untapped-demand research: "ok lets do it").
//
// Lucasfilm and Wizards announced a multi-year Star Wars Universes Beyond collaboration on 8 December 2026, the first set in 2027.
// Nothing else is official yet: no set name, no release date, no product list, no price. This page says exactly that, lets a
// visitor ask for ONE email when stores in their region open pre-orders, and shows what the last Universes Beyond booster boxes
// cost at our stores today, so it is useful from day one.
//
// Facts only (CLAUDE.md: never invent a price, an MSRP or a release date):
// - The announcement facts below are dated and sourced. No guessed month: stores already write "Ships August 2027" on pre-order
//   pages, but Wizards has given only the year, so the page says "Date not announced".
// - The set has no row in lib/sets.ts on purpose: a row needs a release date. When Scryfall lists the set (Wizards names it, "early
//   2027"), set discovery adds it (lib/set-discovery.ts) and every store's pre-order is filed under it. starWarsSets() finds it by
//   name, so the hub, its product list and the alert's feed item turn on by themselves.
// - The pre-order alert is a back-in-stock watch on RiftCompare's shared service (kind "restock") for the feed item STAR_WARS_ALERT_ID
//   (lib/alert-feed.ts). The item has no price in a region until a Star Wars set product has an open offer there, so the watch waits
//   (a restock watch is never removed for having no price) and emails once when the first pre-order is priced.
// - Indexable in the US only (one copy in Google, not seven near-identical ones during the December core update); the other regions
//   are live, noindex, follow, and out of the sitemap.
//
// Pure: no database or file access (the page loads; tests/star-wars.test.ts checks the rules).
import { SETS, type MtgSet } from "./sets";
import type { Region } from "./regions";

export const STAR_WARS_PATH = "/star-wars";
/** The alert feed's item for "a Star Wars set product has an open offer in this region". */
export const STAR_WARS_ALERT_ID = "watch:star-wars";
export const STAR_WARS_ALERT_NAME = "MTG Star Wars pre-orders";
/** The one region whose copy Google sees. */
export const STAR_WARS_INDEXED: readonly Region[] = ["us"];

export const starWarsIndexed = (region: string): boolean => (STAR_WARS_INDEXED as readonly string[]).includes(region);

const NAME = /\bstar\s*wars\b/i;

/** Magic sets on the site whose name says Star Wars (none until Scryfall lists the first one), newest first. */
export function starWarsSets(sets: readonly MtgSet[] = SETS): MtgSet[] {
  return sets.filter((s) => NAME.test(s.name)).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
}

export const isStarWarsSet = (setCode: string | null | undefined, sets: readonly MtgSet[] = SETS): boolean =>
  !!setCode && starWarsSets(sets).some((s) => s.code === setCode);

/** What Lucasfilm and Wizards have said, each with its source. Updated by hand when Wizards says more. */
export const ANNOUNCED = {
  on: "2026-12-08",
  source: "StarWars.com and Wizards of the Coast, 8 December 2026",
  sourceUrl: "https://www.starwars.com/news/star-wars-magic-the-gathering",
  facts: [
    "Star Wars is coming to Magic: The Gathering as a multi-year Universes Beyond collaboration between Lucasfilm and Wizards of the Coast.",
    "The first Star Wars set is due in 2027, the year of Star Wars' 50th anniversary.",
    "It will be playable in paper and on MTG Arena.",
    "Wizards says more details come early in 2027.",
  ],
  notYet: ["the set's name", "a release date", "which products (booster boxes, bundles, Commander decks)", "prices"],
} as const;

/** Store pre-order titles the last import could not file (data/sets/unknown-preorders.json), as importer.ts writes them. */
export interface UnfiledPreorder {
  store: string;
  market: string;
  title: string;
}

/** Distinct stores per market already titling a Star Wars Magic pre-order the site cannot file yet (the set has no name). */
export function unfiledStarWarsStores(rows: readonly UnfiledPreorder[]): Map<string, number> {
  const by = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!NAME.test(r.title)) continue;
    const s = by.get(r.market) ?? new Set<string>();
    s.add(r.store);
    by.set(r.market, s);
  }
  return new Map([...by].map(([m, s]) => [m, s.size]));
}

/** The Universes Beyond sets the "what the last launches cost today" table compares: released, newest first, at most `take`. */
export function recentUniversesBeyond(today: string, take = 6, sets: readonly MtgSet[] = SETS): MtgSet[] {
  return sets
    .filter((s) => s.series === "Universes Beyond" && s.releaseDate <= today && !NAME.test(s.name))
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
    .slice(0, take);
}

/** The product types the table prices a set by: the box a buyer asks about first. */
export const UB_TABLE_TYPES = ["Play Booster Box", "Collector Booster Box", "Bundle"] as const;

export interface UbRow {
  set: MtgSet;
  /** Cheapest open price per type in the region, with the product's slug; null when no store has it open. */
  cells: Record<(typeof UB_TABLE_TYPES)[number], { slug: string; cents: number; stores: number } | null>;
}

/** Folds today's open products of the compared sets into one row per set (cheapest product of each type). */
export function ubRows(
  sets: readonly MtgSet[],
  cards: readonly { slug: string; setCode: string | null; productType: string; lowestPriceCents: number | null; inStockStores: number; marketplaceOpen: boolean }[],
): UbRow[] {
  return sets.map((set) => {
    const cells = Object.fromEntries(UB_TABLE_TYPES.map((t) => [t, null])) as UbRow["cells"];
    for (const c of cards) {
      if (c.setCode !== set.code || !c.lowestPriceCents || c.lowestPriceCents <= 0) continue;
      if (c.inStockStores + (c.marketplaceOpen ? 1 : 0) <= 0) continue;
      const t = c.productType as (typeof UB_TABLE_TYPES)[number];
      if (!UB_TABLE_TYPES.includes(t)) continue;
      const cur = cells[t];
      if (!cur || c.lowestPriceCents < cur.cents) cells[t] = { slug: c.slug, cents: c.lowestPriceCents, stores: c.inStockStores };
    }
    return { set, cells };
  });
}

export const STAR_WARS_FAQ = (regionName: string, unfiled: number): { q: string; a: string }[] => [
  {
    q: "When does the Magic: The Gathering Star Wars set come out?",
    a: "Wizards of the Coast and Lucasfilm have said 2027 and nothing more precise. Some stores print a ship month on their pre-order pages; that is the store's own guess until Wizards announces a date. This page shows the date as soon as Wizards publishes it.",
  },
  {
    q: "Can I pre-order MTG Star Wars booster boxes?",
    a:
      unfiled > 0
        ? `A few stores already list pre-orders (${unfiled} we track in ${regionName}), before Wizards has named the set or its products. We compare prices once the set has a name, so every store files the same product the same way. Set the alert on this page and we email you once when stores in ${regionName} have a priced pre-order.`
        : `Not at the stores we track in ${regionName} yet. Wizards has not named the set or its products. Set the alert on this page and we email you once when a store in ${regionName} opens a priced pre-order.`,
  },
  {
    q: "How much will a Star Wars Play Booster Box cost?",
    a: "No price has been announced. The table on this page shows what the most recent Universes Beyond booster boxes cost at stores today, which is the closest real guide we have; we do not guess a price for the Star Wars set.",
  },
  {
    q: "Is the Star Wars set legal in Standard?",
    a: "Wizards has not said yet. We add it here when they do.",
  },
];
