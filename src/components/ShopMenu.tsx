import { inSeason, saleStrip } from "@/lib/black-friday";
import { openPreorderGuides } from "@/lib/preorder-guides";
import { featureOrder, menuSets } from "@/lib/release";
import type { Region } from "@/lib/regions";
import { slugify } from "@/lib/sealed-title";
import { SERIES_ORDER, SET_BY_CODE, SETS } from "@/lib/sets";
import { sectionHref, type SectionKey } from "@/lib/site";

/** The card prices hub (lib/cards.ts CARDS_HUB; cards.ts reads the disk, this file reaches the browser). */
const CARDS_HUB = "/card-prices";

export type MenuLink = { href: string; label: string };
/** `href`: the column's heading is a link too (the series columns go to their block on the sets page). */
export type MenuColumn = { title: string; links: MenuLink[]; href?: string };

/** The series (era) the header's "Sets" menu and the phone menu's "Sets by series" group draw, newest first, and how many each shows. */
export const SETS_MENU_SERIES = 4;
const PER_SERIES = 4;

/** Where a series sits on the sets page: its block's id there (sets/page.tsx uses the same slugify). */
export const seriesHref = (region: string, series: string): string => `/${region}/sets#${slugify(series)}`;

/** The series that have at least one set the region lists (a set no store lists has no page), in the sets page's order. Pure. */
export function listedSeries(listed?: ReadonlySet<string> | null): string[] {
  return SERIES_ORDER.filter((series) => SETS.some((s) => s.series === series && (!listed || listed.has(s.code))));
}

/**
 * The desktop "Sets" dropdown: one column per series (the era a collector says: "Scarlet & Violet", "Universes Beyond"), its newest
 * sets under it, and the heading goes to the series' block on the sets page. Only sets the region lists, so no dead link; the same
 * destinations as the phone menu, a static list with no read. Pure.
 */
export function setsMenuColumns(region: Region, today: string = new Date().toISOString().slice(0, 10), listed?: ReadonlySet<string> | null): MenuColumn[] {
  return listedSeries(listed)
    .slice(0, SETS_MENU_SERIES)
    .map((series) => {
      const codes = SETS.filter((s) => s.series === series && (!listed || listed.has(s.code))).map((s) => s.code);
      const links = featureOrder(codes, today)
        .slice(0, PER_SERIES)
        .map((c) => SET_BY_CODE.get(c)!)
        .map((set) => ({ href: `/${region}/sets/${set.slug}`, label: set.releaseDate > today ? `${set.name} (pre-order)` : set.name }));
      return { title: series, href: seriesHref(region, series), links: [...links, { href: seriesHref(region, series), label: `All ${series} sets →` }] };
    })
    .concat([
      // Coming soon: the open pre-order guides and the release calendar, here with the sets since the Deals menu went down to five
      // entries (owner, 2026-11-23 UX review, P2 16).
      {
        title: "Coming soon",
        href: sectionHref(region, "releases"),
        links: [
          ...openPreorderGuides(today, region).map(({ set }) => ({ href: `/${region}/preorders/${set.slug}`, label: `${set.name} pre-orders` })),
          { href: sectionHref(region, "releases"), label: "Release calendar" },
        ],
      },
    ]);
}

/**
 * The desktop "All sealed" dropdown's columns (lg and up), category-first like the big skin and card marketplaces: what kind of
 * product, which set, and the value pages. The same destinations the phone menu and the footer already link, so it adds no page
 * and no read: a static list (sets from lib/sets.ts, in release.ts featureOrder: the newest released set first, never a pre-order).
 * Ported from DexCompare (CompareEmpire #68, 2026-10-28). Pure, so the tests pin it.
 */
export function shopMenuColumns(region: Region, today: string = new Date().toISOString().slice(0, 10), listed?: ReadonlySet<string> | null): MenuColumn[] {
  const s = (key: SectionKey, label: string): MenuLink => ({ href: sectionHref(region, key), label });
  const type = (slug: string, label: string): MenuLink => ({ href: `/${region}/type/${slug}`, label });
  // Eight, as the phone menu lists (lib/nav.ts): the sidebar that listed them on every desktop page is gone (2026-11-13), and with
  // seven here the eighth newest set had lost its link from every page.
  const sets = menuSets(8, today, listed)
    .map((c) => SET_BY_CODE.get(c)!)
    .map((set) => ({ href: `/${region}/sets/${set.slug}`, label: set.releaseDate > today ? `${set.name} (pre-order)` : set.name }));
  return [
    {
      title: "By product",
      links: [
        s("boosterBoxes", "Play booster boxes"),
        s("collectorBoxes", "Collector booster boxes"),
        s("bundles", "Bundles"),
        s("commanderDecks", "Commander decks"),
        s("secretLair", "Secret Lair drops"),
        type("prerelease-packs", "Prerelease packs"),
        type("starter-kits", "Starter kits"),
        type("play-booster-packs", "Play booster packs"),
        type("collector-booster-packs", "Collector booster packs"),
      ],
    },
    { title: "By set", links: [...sets, s("sets", "Every set →")] },
    {
      title: "By value",
      links: [s("perPack", "Cheapest boxes & packs"), s("deals", "Deals"), s("backInStock", "Back in stock"), s("priceMoves", "Price moves"), s("market", "The market this week"), s("outOfPrint", "Older sets in stock"), s("sealed", "Browse & filter all →")],
    },
  ];
}

/**
 * The header's "Deals" dropdown: the best prices, stock and price movement, and what is coming (pre-order hubs while open, the
 * calendar). In season (lib/black-friday.ts inSeason: 1 November to a week after Cyber Monday) BOTH sale pages lead it, the one whose
 * strip is up first (saleStrip): Black Friday, then Cyber Monday from the Sunday after it. Black Friday was an entry of its own in
 * the header's row until 2026-11-13, and both were in the sidebar, which is gone: the menu is on every page, the region-less ones
 * included (/, /about, /blog), so each sale page keeps a link from all of them.
 */
export function dealsMenuColumns(region: Region, today: string = new Date().toISOString().slice(0, 10)): MenuColumn[] {
  const s = (key: SectionKey, label: string): MenuLink => ({ href: sectionHref(region, key), label });
  const bf = s("blackFriday", "Black Friday");
  const cm = s("cyberMonday", "Cyber Monday");
  // Five entries at most (owner, 2026-11-23 UX review, P2 16: "nine near-overlapping entries … reduce to four or five, with
  // seasonal pages as one highlighted item"). The season's ONE sale page leads, starred; the pre-order guides and the release
  // calendar moved to the Sets menu's "Coming soon"; the weekly digest and older sets are one click away on the deals page.
  const sale = !inSeason(today) ? [] : [{ ...(saleStrip(today)?.key === "cyberMonday" ? cm : bf), label: `★ ${saleStrip(today)?.key === "cyberMonday" ? "Cyber Monday" : "Black Friday"}` }];
  return [
    { title: "Deals", href: sectionHref(region, "deals"), links: [...sale, s("deals", "Today's deals"), s("perPack", "Cheapest boxes & packs"), s("backInStock", "Back in stock"), s("priceMoves", "Price moves")] },
    // Single cards (owner, 2026-12-19): the card prices hub had no menu link (lib/nav.ts has the phone menu's copy).
    { title: "Card prices", href: CARDS_HUB, links: [{ href: CARDS_HUB, label: "Most valuable cards" }, { href: `${CARDS_HUB}/compare`, label: "Compare one card" }, { href: `${CARDS_HUB}/movers`, label: "Rising card prices" }, { href: `${CARDS_HUB}/search`, label: "Search a card" }] },
  ];
}

/** The header's "Guides" dropdown: reading and tools, the places that are not a product. */
export function guidesMenuColumns(region: Region): MenuColumn[] {
  const s = (key: SectionKey, label: string): MenuLink => ({ href: sectionHref(region, key), label });
  return [
    { title: "Learn & play", links: [s("guides", "Buying guides"), { href: "/events", label: "Events near you" }, { href: "/card-scanner", label: "Card scanner" }, s("tools", "Tools"), { href: `/${region}/tools/deck-price-checker`, label: "Price a decklist" }, { href: `/${region}/tools/commander-deck-value`, label: "Commander deck values" }, s("daily", "Price Duel game"), { href: "/blog", label: "Blog" }, { href: "/creators", label: "Creators" }, { href: "/forum", label: "Community forum" }, { href: "/giveaway", label: "Giveaway" }] },
    // Stores had an entry of its own in the header's row until 2026-11-13 (four sections now, each with its menu); the booster box
    // guide was the sidebar's first link on every desktop page.
    { title: "The data", links: [s("stores", "Stores we compare"), { href: `/${region}/guides/mtg-booster-box-prices`, label: "Booster box prices" }, s("thisWeek", "This week's digest"), s("market", "The market this week"), s("releases", "Release calendar")] },
  ];
}
