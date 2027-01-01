// The blog: dated posts at /blog/<slug>, region-less (one canonical URL), each built from the stores' live listings in every market
// we compare. This file is the registry. It is pure (no database, no React), so the sitemap, the OG route, next.config.js's tests
// and tests/guides.test.ts read it as it stands.
//
// The posts are the old MTG Compare's (a singles site until 2026-10-21) where their subject still makes sense for sealed product,
// at their old slugs, so their URLs keep working. The singles-only posts (card prices, rarities, price movers…) are DROPPED_POSTS:
// next.config.js sends each to /blog with a 308. Old /guides/<slug> posts are sent to their /blog/<slug> or to /blog.
//
// The writing rules are the guides' (src/content/guides/index.ts): only facts we are sure of, with their source; live numbers say
// "today"; no currency conversion; nothing may match BANNED_COPY; no pull rates, EV, investment or trend claims.

export type PostSlug =
  | "universes-beyond-took-over-magic-sealed"
  | "star-trek-mtg-chase-cards"
  | "star-trek-collector-booster-contents"
  | "reality-fracture-chase-cards"
  | "reality-fracture-collector-booster-products"
  | "magic-star-trek-release-date-products"
  | "magic-star-trek-commander-decks"
  | "magic-star-trek-mechanics-explained"
  | "where-to-buy-magic-star-trek"
  | "cheapest-magic-booster-boxes"
  | "magic-booster-box-prices"
  | "where-to-buy-magic-cards"
  | "are-magic-cards-cheaper-abroad";

export interface Post {
  slug: PostSlug;
  title: string;
  description: string;
  kicker: string;
  /** First published (the old site's date, kept), and last substantively edited (the sealed rewrite). */
  published: string;
  updated: string;
  /**
   * Live for readers but noindex and out of the sitemap (Job D, the page scorecard of 2026-11-23): set only on a post that ranked
   * past Google's page 3 with no clicks and no visits, while a stronger page covers the same query. The blog index still lists it.
   */
  noindex?: true;
}

const SEALED = "2026-10-21";

/** Newest first. */
export const POSTS: readonly Post[] = [
  {
    slug: "universes-beyond-took-over-magic-sealed",
    title: "How Universes Beyond took over Magic sealed, 2022 to 2026",
    description:
      "Licensed sets went from one a year to more than half of the Magic release calendar. The count by year, what it did to the sealed shelf, and what is dated next.",
    kicker: "Universes Beyond",
    published: "2026-11-04",
    updated: "2026-12-26",
  },
  {
    slug: "star-trek-mtg-chase-cards",
    title: "Star Trek MTG Chase Cards: Prices and Every Mythic",
    description:
      "The dearest Star Trek MTG cards and what they sell for, every mythic rare, the Signed Headliner cards, and which booster box carries them.",
    kicker: "Star Trek",
    published: "2026-10-24",
    updated: "2027-01-01",
  },
  {
    slug: "star-trek-collector-booster-contents",
    title: "Star Trek Collector Booster: what's in each pack",
    description:
      "What's in a Star Trek Collector Booster slot by slot, the Booster Fun it can hold, how it compares with a Play Booster, and today's box prices.",
    kicker: "Star Trek",
    published: "2026-10-24",
    updated: "2026-10-24",
  },
  {
    slug: "reality-fracture-chase-cards",
    title: "Reality Fracture Chase Cards: Prices and All 26 Mythics",
    description:
      "The dearest Reality Fracture cards and what they sell for, every mythic rare, the serialized Bloodline Recollector, and which box to open for them.",
    kicker: "Reality Fracture",
    published: "2026-10-24",
    updated: "2027-01-01",
  },
  {
    slug: "reality-fracture-collector-booster-products",
    title: "Reality Fracture Collector Booster and every product",
    description:
      "What's in a Reality Fracture Collector Booster, Bundle, Secret Lair Bundle, Draft Night and Commander decks, the US MSRPs, and today's prices.",
    kicker: "Reality Fracture",
    published: "2026-10-24",
    updated: "2026-10-24",
  },
  {
    slug: "magic-star-trek-release-date-products",
    title: "MTG Star Trek release date, prerelease and every product",
    description:
      "When Magic: The Gathering | Star Trek comes out, its prerelease and Arena dates, every sealed product and what it holds, with today's prices in each market.",
    kicker: "Star Trek",
    published: "2026-10-16",
    updated: SEALED,
  },
  {
    slug: "magic-star-trek-commander-decks",
    title: "MTG Star Trek Commander decks: all 4 precons explained",
    description:
      "The four Star Trek Commander decks and their Collector's Editions: what each holds, the colours and themes reported so far, and today's prices.",
    kicker: "Star Trek",
    published: "2026-10-16",
    updated: SEALED,
    // Position 35, 39 impressions, 0 clicks and 0 visits in the 28 days to 20 Nov; the Star Trek set hub and its four deck pages
    // carry the same query with live prices.
    noindex: true,
  },
  {
    slug: "magic-star-trek-mechanics-explained",
    title: "MTG Star Trek mechanics: assimilate, federation, dilemma",
    description:
      "The new mechanics of Magic: The Gathering | Star Trek in Wizards of the Coast's own words, the set's Booster Fun, and where its boosters are in stock.",
    kicker: "Star Trek",
    published: "2026-10-16",
    updated: SEALED,
  },
  {
    slug: "where-to-buy-magic-star-trek",
    // Job D (page scorecard 2026-11-23): position 10.4, 26 impressions, 0 clicks under the pre-order title. The set has been
    // out since 13 Nov, so the title names what a buyer looks for now, and the post opens with the US's cheapest of each kind.
    title: "Where to buy MTG Star Trek: cheapest box, Bundle and decks",
    description:
      "The cheapest Star Trek Play Booster box, Collector Booster box, Bundle and Commander deck in the US today, then every market we compare in its own currency.",
    kicker: "Star Trek",
    published: "2026-10-14",
    updated: "2026-11-28",
  },
  {
    slug: "cheapest-magic-booster-boxes",
    title: "The cheapest Magic booster boxes in stock",
    description:
      "The cheapest Magic: The Gathering booster boxes in stock in each market we compare today, with the price per pack where the pack count is certain.",
    kicker: "Booster boxes",
    published: "2026-10-14",
    updated: SEALED,
  },
  {
    slug: "magic-booster-box-prices",
    title: "Magic booster box prices: the dearest boxes in stock",
    description:
      "The most expensive Magic: The Gathering booster boxes in stock in each market today, and how Play, Collector, Draft and Set Booster boxes differ.",
    kicker: "Booster boxes",
    published: "2026-10-08",
    updated: SEALED,
  },
  {
    slug: "where-to-buy-magic-cards",
    title: "Where to buy Magic: The Gathering sealed: 7 markets compared",
    description:
      "How many stores sell Magic sealed in the US, the UK, Australia, Canada, New Zealand, Europe and Singapore, what's in stock today, and who carries the most.",
    kicker: "Where to buy",
    published: "2026-10-08",
    updated: SEALED,
  },
  {
    slug: "are-magic-cards-cheaper-abroad",
    title: "Are Magic cards cheaper abroad? One box in 7 markets",
    description:
      "The same Magic booster box in seven markets, each at its own store price and currency, and what importing one adds once postage and tax are counted.",
    kicker: "Across markets",
    published: "2026-10-08",
    updated: SEALED,
  },
];

/** The old site's posts with no sealed subject: each is a 308 to /blog (next.config.js). */
export const DROPPED_POSTS: readonly string[] = [
  "magic-star-trek-spoilers",
  "magic-card-price-movers",
  "commander-staples-prices",
  "cheapest-magic-mythic-rares-by-colour",
  "most-expensive-magic-cards",
  "magic-set-value-concentration",
  "newest-magic-set-chase-cards",
];

/**
 * Old posts whose subject has a page again (Search Recovery, 2026-11-26): a 308 to that page, not to /blog. The old
 * /guides/magic-card-rarities-explained still ranked about 7 for "how to identify rare magic the gathering cards"
 * (176 impressions in 90 days, rising to 21 a day by 23 Nov) while landing on the blog index; the 20 Nov guide answers it.
 */
export const REHOMED_POSTS: Readonly<Record<string, string>> = {
  "magic-card-rarities-explained": "/us/guides/how-to-identify-rare-magic-cards",
};

/** The old site served these posts at /guides/<slug>: next.config.js sends each to its /blog/<slug>, or to /blog when dropped. */
export const OLD_GUIDE_POSTS: readonly string[] = [
  "where-to-buy-magic-cards",
  "are-magic-cards-cheaper-abroad",
];

export const POST_BY_SLUG: ReadonlyMap<string, Post> = new Map(
  POSTS.map((p) => [p.slug, p]),
);
export const postPath = (slug: string) => `/blog/${slug}`;

/** The <title>: the template adds " | MTG Compare" when the whole still fits in 60; otherwise the title alone. */
export function postMetaTitle(title: string): string | { absolute: string } {
  return title.length + " | MTG Compare".length <= 60
    ? title
    : { absolute: title };
}
