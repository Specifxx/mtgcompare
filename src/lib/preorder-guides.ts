// The pre-order pages (/<region>/preorders/<set slug>): one per upcoming set
// that has been announced in enough detail to say what each product IS, not
// just what stores ask for it. Ported from Rift Compare's /radiance-preorders,
// which became that site's biggest pre-release landing page.
//
// Facts only, each from Wizards of the Coast's own announcements (magic.wizards.com,
// the Wizards Play Network) and dated: no prices here. The page's prices are the
// stores' live pre-order listings (ProductStat + Offer), and US MSRP comes from
// lib/rrp.ts like everywhere else — never typed twice.
//
// SELF-RETIRING: a guide's set is a pre-order only until its releaseDate in
// lib/sets.ts (isPreorderSet). From release day the page says it is out, points
// at the set page, drops out of the sitemap and is noindexed. A guide can then
// be deleted at leisure; nothing else depends on it.
import { SETS, SET_BY_CODE, SET_BY_SLUG, type MtgSet } from "./sets";
import type { TypeKey } from "./sealed-title";
import { setPricedIn } from "./priced-sets";

export interface PreorderProduct {
  /** The product type the importer files it under (lib/sealed-title.ts). */
  type: TypeKey;
  /** What is in the box, from TPCi's product listing. */
  contents: string;
  /**
   * false: don't print lib/rrp.ts's US MSRP for this product on the pre-order
   * page, because the set's own announcement gives a different list price and
   * neither is confirmed yet. Default: printed (US page only).
   */
  msrp?: false;
}

/** A fact the guide prints with its source named beside it (a report, not TPCi's own words), so a reader can weigh it. */
export interface Attributed {
  text: string;
  /** "ICv2, 1 October 2026": who said it, and when. */
  source: string;
}

export interface PreorderGuide {
  setCode: string;
  /** "Mega Evolution—Delta Reign": the full English product-line name. */
  fullName: string;
  /** Prerelease events at participating stores (YYYY-MM-DD), when announced. */
  prereleaseFrom: string | null;
  /** Magic: The Gathering Live, when announced (YYYY-MM-DD). */
  liveDate: string | null;
  /** "over 135 cards", as TPCi words it. */
  cardCount: string;
  /** The Pokémon the set is built around. */
  headliners: string[];
  /** What the set holds, line by line, as TPCi's set description lists it ("6 Pokémon ex"); `makeupSource` says who reported it. */
  makeup: string[];
  makeupSource: string;
  /** A card type or rule new with the set (Delta Reign: Legendary Stadiums), or null. */
  newFeature: { name: string; text: string; source: string } | null;
  /**
   * Prerelease: where it is played, the size of its Build & Battle Box's ready-to-play deck and the box's promo cards (the box's
   * contents are the build-battle product's), with who reported them.
   */
  prerelease: { where: string; deckCards: number; promos: string[]; source: string } | null;
  /** Questions only this set raises (Nauctis: the renamed boosters), first in the page's FAQ after the release date. Facts from `sources`. */
  faqs?: { q: string; a: string }[];
  /** Dated reports about buying the set (a sold-out first wave, say), each attributed. Never a price. */
  notes: Attributed[];
  products: PreorderProduct[];
  /** Where the facts above come from. */
  sources: { label: string; url: string }[];
  /** When the facts were last checked against the sources (YYYY-MM-DD). */
  checked: string;
}

// Empty since the Magic port (2026-10-21): the one guide here was a Pokémon set's. A Magic set's guide needs its own sourced facts
// in this shape; until one is written, Star Trek's dates and products are in src/content/star-trek.ts (the guides and the blog).
export const PREORDER_GUIDES: PreorderGuide[] = [
  {
    // Wizards of the Coast's Star Trek product page (read 2026-10-14: the release date and the product line-up) and its "Collecting
    // Magic: The Gathering | Star Trek" article (published 2026-07-14, read 2026-10-16: the prerelease dates, the MTG Arena date,
    // the four Commander decks by name and every product's contents). Carried over from the old MTG Compare's lib/preorders.ts
    // and lib/blog/star-trek.ts, where each line is dated. Left out because Wizards has not published them: the card count, the
    // face commanders and the decklists. Pack counts are lib/packs.ts's, list prices lib/rrp.ts's.
    setCode: "trk",
    fullName: "Magic: The Gathering | Star Trek",
    prereleaseFrom: "2026-11-06",
    liveDate: "2026-11-10",
    cardCount: "",
    headliners: [],
    makeup: [],
    makeupSource: "Wizards of the Coast's Collecting Star Trek article, read 16 October 2026",
    newFeature: {
      name: "Assimilate",
      text: "The assimilate keyword action gives you control of a creature or puts a creature card onto the battlefield under your control. Either way, a +1/+1 counter is put on that creature, and it becomes a Borg artifact creature and loses its other creature types",
      source: "Wizards of the Coast, 14 July 2026",
    },
    prerelease: null,
    notes: [
      { text: "Wizards cancelled the Star Trek Beginner Box in every region", source: "Wizards of the Coast, 21 September 2026" },
      { text: "Headliner Signed cards, autographed by the actors, can be pulled from Collector Boosters of every language, and are always in English", source: "Wizards of the Coast, 14 July 2026" },
    ],
    products: [
      { type: "play-booster-box", contents: "30 Play Boosters of 14 Magic cards (the Play Booster display)" },
      { type: "collector-booster-box", contents: "12 Collector Boosters of 15 cards" },
      {
        type: "bundle",
        contents: "9 Play Boosters, 30 basic lands (15 traditional foil and 15 non-foil), 1 traditional foil promo card, 2 reference cards, an oversized spindown life counter and a card-storage box",
      },
      { type: "special-bundle", contents: "The Beam Me Up Bundle: 8 Play Boosters and 1 Collector Booster, the Bundle's 30 basic lands, 2 of the 8 traditional foil Beam Me Up Bundle promo cards, 2 reference cards, a spindown life counter and a storage box" },
      { type: "draft-night", contents: "12 Play Boosters, 1 Collector Booster, 90 non-foil basic lands, 10 non-foil double-sided tokens and a draft insert: a kit for a Pick-Two Draft with four players" },
      { type: "commander-deck", contents: "Four ready-to-play 100-card decks, Federation Fleet, Landing Party, Klingon Fury and We Are the Borg, each also sold as a Collector's Edition in surge foil" },
      { type: "scene-box", contents: "Two boxes, Enterprise-Q and Divergent Timeline: 3 Play Boosters, 6 traditional foil borderless scene cards that make one picture, 6 art cards and a display easel" },
      { type: "prerelease-pack", contents: "6 Play Boosters, 1 traditional foil rare or mythic rare, a deck box and a spindown die: what you play with at a prerelease event", msrp: false },
      { type: "play-booster", contents: "One Play Booster of 14 Magic cards" },
      { type: "collector-booster", contents: "One Collector Booster of 15 cards" },
    ],
    sources: [
      { label: "Wizards of the Coast: Magic: The Gathering | Star Trek", url: "https://magic.wizards.com/en/products/star-trek" },
      { label: "Wizards of the Coast: Collecting Magic: The Gathering | Star Trek (14 July 2026)", url: "https://magic.wizards.com/en/news/feature/collecting-star-trek" },
      { label: "Wizards Play Network: Star Trek dates and details", url: "https://wpn.wizards.com/en/news/star-trek-dates-and-details" },
    ],
    checked: "2026-10-16",
  },
  {
    // Wizards' "Collecting Nauctis: The Sunken Realm" (published 2026-11-13: the dates, every product's contents) and "Updating Our
    // Boosters in 2027" (2026-10-05: the new name, God Packs, no guaranteed foil), both read 2026-12-25. Left out because Wizards has
    // not published them: the card count and the decklists. A "Booster Pack" is what the site files as a Play Booster.
    setCode: "nau",
    fullName: "Nauctis: The Sunken Realm",
    prereleaseFrom: "2027-01-29",
    liveDate: "2027-02-02",
    cardCount: "",
    headliners: [],
    makeup: [],
    makeupSource: "",
    newFeature: {
      name: "Booster Packs and God Packs",
      text: "Wizards calls Play Boosters “Booster Packs” from this set on, so a store’s Nauctis “Booster Box” is the Play Booster Box on this page. About 1 Booster Pack in 1,000 and 1 Collector Booster in 300 is a God Pack, filled with rares and mythic rares. A Booster Pack no longer guarantees a foil: any foil in one is a rare or mythic rare",
      source: "Wizards of the Coast, 5 October 2026",
    },
    faqs: [
      {
        q: "Is a Nauctis Booster Box the same as a Play Booster Box?",
        a: "Yes. Wizards of the Coast calls Play Boosters “Booster Packs” from Nauctis on, and some stores still use the old name. Either way it is the box of 30 packs with 14 cards each, not the Collector Booster Box of 12.",
      },
      {
        q: "What are the odds of a God Pack in Nauctis?",
        a: "About 1 in 1,000 Booster Packs and 1 in 300 Collector Boosters, per Wizards of the Coast. A God Pack is filled with rares and mythic rares. With 30 packs in a Booster Box and 12 in a Collector Booster Box, most boxes will not have one.",
      },
    ],
    prerelease: null,
    notes: [],
    products: [
      { type: "play-booster-box", contents: "30 Booster Packs (the new name for Play Boosters) of 14 Magic cards, and a Box Topper with one sunken treasures card" },
      { type: "collector-booster-box", contents: "12 Collector Boosters of 12 Magic cards, and a Box Topper with one sunken treasures card" },
      { type: "bundle", contents: "9 Booster Packs, 1 traditional foil promo card, 30 basic lands (10 traditional foil and 20 non-foil), 2 reference cards, a spindown die and a card-storage box" },
      { type: "special-bundle", contents: "The Secret Lair Bundle: 6 Booster Packs, 2 Collector Boosters, 2 of the 10 traditional foil Secret Lair Bundle promo cards, 20 traditional foil full-art basic lands, a spindown die and a storage box" },
      { type: "draft-night", contents: "12 Booster Packs, 1 Collector Booster, 90 non-foil basic lands, 10 non-foil double-sided tokens and a draft insert" },
      { type: "commander-deck", contents: "Four ready-to-play 100-card decks, Merfolk Regiment, Terrors of the Abyss, Blood in the Water and Seal the Deal, each also sold as a Premium Edition with every card in traditional foil" },
      { type: "prerelease-pack", contents: "6 Booster Packs, 1 traditional foil rare or mythic rare, a deck box and a spindown die: what you play with at a prerelease event", msrp: false },
      { type: "play-booster", contents: "One Booster Pack (the new name for a Play Booster) of 14 Magic cards" },
      { type: "collector-booster", contents: "One Collector Booster of 12 Magic cards" },
    ],
    sources: [
      { label: "Wizards of the Coast: Collecting Nauctis: The Sunken Realm (13 November 2026)", url: "https://magic.wizards.com/en/news/feature/collecting-nauctis-the-sunken-realm" },
      { label: "Wizards of the Coast: Updating Our Boosters in 2027 (5 October 2026)", url: "https://magic.wizards.com/en/news/announcements/updating-our-boosters-in-2027" },
    ],
    checked: "2026-12-25",
  },
];

const BY_CODE = new Map(PREORDER_GUIDES.map((g) => [g.setCode, g]));

/** US MSRP may be printed for this product type on the guide's page (see PreorderProduct.msrp). */
export function guideShowsMsrp(guide: PreorderGuide, type: TypeKey): boolean {
  return guide.products.find((p) => p.type === type)?.msrp !== false;
}

export function preorderGuide(setCode: string | null | undefined): PreorderGuide | null {
  return setCode ? BY_CODE.get(setCode) ?? null : null;
}

// AUTOMATIC PAGES (2026-11-02). A set in lib/sets.ts with no written guide still gets its pre-order page, from a blank guide
// (blankGuide): the set's name and dates, the stores' price lists and the generic FAQ, and none of the sourced facts a written guide
// adds (contents, prerelease, card count, sources). So adding the next set to sets.ts, which the importer needs anyway, is the whole
// job; a guide written later fills the same page. A guide-less page lives while the set is upcoming and for AUTO_DAYS_AFTER days after
// release (noindexed, saying the set is out), then the URL redirects to the set page.
export const AUTO_DAYS_AFTER = 45;

/** A guide with no facts beyond the set itself (see above). */
export function blankGuide(set: Pick<MtgSet, "code" | "name">): PreorderGuide {
  return {
    setCode: set.code,
    fullName: set.name,
    prereleaseFrom: null,
    liveDate: null,
    cardCount: "",
    headliners: [],
    makeup: [],
    makeupSource: "",
    newFeature: null,
    prerelease: null,
    notes: [],
    products: [],
    sources: [],
    checked: "",
  };
}

const todayIso = () => new Date().toISOString().slice(0, 10);

/** A set's page is live: it has a written guide, or it is upcoming or released within AUTO_DAYS_AFTER days. */
function pageLive(set: Pick<MtgSet, "code" | "releaseDate">, today: string): boolean {
  if (BY_CODE.has(set.code)) return true;
  const age = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${set.releaseDate}T00:00:00Z`)) / 86_400_000;
  return Number.isFinite(age) && age <= AUTO_DAYS_AFTER;
}

/** The guide (written, else blank) and its set for a URL slug, or null (the page 404s, or redirects to the set page). */
export function preorderGuideBySlug(slug: string, today = todayIso()): { guide: PreorderGuide; set: MtgSet } | null {
  const set = SET_BY_SLUG.get(slug);
  if (!set || !pageLive(set, today)) return null;
  return { guide: BY_CODE.get(set.code) ?? blankGuide(set), set };
}

/** The path under a region: /<region>/preorders/<set slug>, for a set whose page is live there (a store there prices it). */
export function preorderPath(region: string, setCode: string, today = todayIso()): string | null {
  const set = SET_BY_CODE.get(setCode);
  return set && pageLive(set, today) && setPricedIn(set.code, region) ? `/${region}/preorders/${set.slug}` : null;
}

/**
 * Every set that has not released yet (by lib/sets.ts) and that a store prices (in `where`, a region or market; anywhere when left
 * out: lib/priced-sets.ts), with its guide (written, else blank), soonest release first. A set no store lists yet has no page and
 * no link: it appears on the release after the first store opens pre-orders.
 */
export function openPreorderGuides(today = todayIso(), where?: string | null): { guide: PreorderGuide; set: MtgSet }[] {
  return SETS.filter((set) => set.releaseDate > today && setPricedIn(set.code, where))
    .map((set) => ({ guide: BY_CODE.get(set.code) ?? blankGuide(set), set }))
    .sort((a, b) => a.set.releaseDate.localeCompare(b.set.releaseDate));
}
