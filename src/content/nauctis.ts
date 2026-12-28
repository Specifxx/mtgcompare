// Nauctis: The Sunken Realm (NAU): what the guides say about the set that is not a price of today's. Both articles are Wizards of the
// Coast's, read 25 December 2026:
//   • "Updating Our Boosters in 2027" (5 October 2026): Play Boosters become Booster Packs, God Packs, no guaranteed foil.
//   • "Collecting Nauctis: The Sunken Realm" (13 November 2026): what each product holds and its US list price.
// The pre-order page's own copy of the contents is lib/preorder-guides.ts; list prices the site compares with are lib/rrp.ts's, and
// tests/preorders.test.ts holds the two together.

export const NAUCTIS_CHECKED = "2026-12-25";

export const WIZARDS_BOOSTERS_2027 = {
  label: "Wizards of the Coast's Updating Our Boosters in 2027 article",
  url: "https://magic.wizards.com/en/news/announcements/updating-our-boosters-in-2027",
};
export const WIZARDS_COLLECTING_NAUCTIS = {
  label: "Wizards of the Coast's Collecting Nauctis article",
  url: "https://magic.wizards.com/en/news/feature/collecting-nauctis-the-sunken-realm",
};

/** Wizards' US list prices for the set, in cents. It gives none for a box or for the Prerelease Pack. */
export const NAUCTIS_MSRP: readonly { name: string; holds: string; msrpUsCents: number }[] = [
  { name: "Booster Pack", holds: "14 cards; 30 packs to a box", msrpUsCents: 549 },
  { name: "Collector Booster", holds: "12 cards; 12 boosters to a box", msrpUsCents: 2699 },
  { name: "Bundle", holds: "9 Booster Packs, a foil promo card and 30 basic lands", msrpUsCents: 5799 },
  { name: "Secret Lair Bundle", holds: "6 Booster Packs, 2 Collector Boosters, 2 foil promo cards and 20 foil basic lands", msrpUsCents: 8999 },
  { name: "Draft Night", holds: "12 Booster Packs, 1 Collector Booster and 90 basic lands", msrpUsCents: 8999 },
  { name: "Commander Deck", holds: "a 100-card deck, one of four", msrpUsCents: 4999 },
  { name: "Premium Edition Commander Deck", holds: "the same deck with every card in foil", msrpUsCents: 7999 },
];

/**
 * TCGplayer's US market price (its average of recent sales) when it first priced each pre-order and on 27 December 2026, in cents.
 * Dated records, never updated in place: TCG Prices reads them daily (Specifxx/tcgcompare, data/history/24947.json).
 */
export const NAUCTIS_TCG_READ = "2026-12-27";
export const NAUCTIS_TCG_PRICES: readonly { slug: string; name: string; first: string; firstUsCents: number; readUsCents: number }[] = [
  { slug: "nauctis-the-sunken-realm-play-booster-box", name: "Play Booster box", first: "2026-11-18", firstUsCents: 17994, readUsCents: 12076 },
  { slug: "nauctis-the-sunken-realm-collector-booster-box", name: "Collector Booster box", first: "2026-11-18", firstUsCents: 49994, readUsCents: 41266 },
  { slug: "nauctis-the-sunken-realm-bundle", name: "Bundle", first: "2026-11-18", firstUsCents: 7995, readUsCents: 5894 },
  { slug: "nauctis-the-sunken-realm-secret-lair-bundle", name: "Secret Lair Bundle", first: "2026-11-19", firstUsCents: 14713, readUsCents: 17878 },
];
