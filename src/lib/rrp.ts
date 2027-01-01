// US MSRP, so US pages can say "below MSRP": a fact about today's listing, not history.
//
// US only, and only where Wizards of the Coast published a list price for the set's product line. Wizards gave none for years and began again
// with Foundations (November 2024), in US dollars, "only ... for certain products"; the site never invents one (CLAUDE.md). Each entry names its source. A box's price is never derived from a
// pack's, and a line whose products differ in price (a Commander deck and its Collector's Edition) has no entry.
import { TYPE_BY_LABEL, type TypeKey } from "./sealed-title";

export { RRP_AS_OF, RRP_NOTE } from "./rrp-note";

const BY_SET: Record<string, Partial<Record<TypeKey, number>>> = {
  // Wizards' "Collecting Magic: The Gathering | Star Trek" article (published 14 July 2026, read 16 October 2026): "MSRPs for
  // Magic: The Gathering | Star Trek will be set as follows". Its Commander Deck ($74.99) and Collector's Edition ($159.99), Beam
  // Me Up Bundle ($99.99) and Scene Box ($41.99) are multi-product lines here, so they carry no per-type MSRP.
  trk: {
    "play-booster": 699,
    "collector-booster": 3799,
    bundle: 6999,
    "draft-night": 11999,
  },
  // Wizards' "Collecting Nauctis: The Sunken Realm" article (published 13 November 2026, read 25 December 2026): "Booster Pack" is the
  // Play Booster under its new name (src/content/nauctis.ts). Its Commander Deck ($49.99) and Premium
  // Edition ($79.99) share a type here, and the Secret Lair Bundle ($89.99) shares Special Bundle with store-made ones: none for them.
  nau: {
    "play-booster": 549,
    "collector-booster": 2699,
    bundle: 5799,
    "draft-night": 8999,
  },
  // Foundations to Reality Fracture: all read on 1 January 2027. Foundations, Foundations Jumpstart and Innistrad Remastered from Wizards'
  // "Magic Returns to Listing MSRP with Foundations" ("all MSRPs will be listed in US dollars"); every other set from its own
  // magic.wizards.com/en/news/feature/collecting-<set> article. Left out on purpose: a line whose products differ in price (Final Fantasy,
  // Marvel Super Heroes and Reality Fracture Commander decks; starter and beginner boxes; scene boxes) and every special bundle.
  fra: { "play-booster": 549, "collector-booster": 2699, bundle: 5799, "draft-night": 8999 },
  hob: { "play-booster": 699, "collector-booster": 3799, bundle: 6999, "gift-bundle": 8999, "draft-night": 11999 },
  msh: { "play-booster": 699, "collector-booster": 3799, "jumpstart-booster": 699, bundle: 6999, "gift-bundle": 8999, "draft-night": 11999 },
  sos: { "play-booster": 549, "collector-booster": 2699, "commander-deck": 4999, bundle: 5799, "draft-night": 8999 },
  tmt: { "play-booster": 699, "collector-booster": 3799, "commander-deck": 6999, bundle: 6999, "draft-night": 11999 },
  ecl: { "play-booster": 549, "collector-booster": 2699, "commander-deck": 4999, bundle: 5799, "draft-night": 8999 },
  tla: { "play-booster": 699, "collector-booster": 3799, "jumpstart-booster": 699, bundle: 6999 },
  spm: { "play-booster": 699, "collector-booster": 3799, bundle: 6999, "gift-bundle": 8999 },
  eoe: { "play-booster": 549, "collector-booster": 2499, "commander-deck": 4499, bundle: 5399 },
  fin: { "play-booster": 699, "collector-booster": 3799, bundle: 6999, "gift-bundle": 8999 },
  tdm: { "play-booster": 549, "collector-booster": 2499, "commander-deck": 4499, bundle: 5399 },
  dft: { "play-booster": 549, "collector-booster": 2499, "commander-deck": 4499, bundle: 5399 },
  inr: { "play-booster": 699, "collector-booster": 2999 },
  j25: { "jumpstart-booster": 549 },
  // Its five Commander decks came out with Reality Fracture (October 2026): the price is that set's article's "Foundations Commander Deck".
  fdn: { "play-booster": 525, "collector-booster": 2499, "commander-deck": 2999, bundle: 4999 },
};

/** A box of boosters -> the single booster Wizards prices. */
const BOOSTER_OF_BOX: Partial<Record<TypeKey, TypeKey>> = {
  "play-booster-box": "play-booster",
  "collector-booster-box": "collector-booster",
  "jumpstart-booster-box": "jumpstart-booster",
};

/** For a booster box: the US MSRP of ONE of its boosters, in cents. Never multiplied up: Wizards sets no price for the box. */
export function boosterMsrpOfBox(type: TypeKey, setCode: string | null): { label: string; cents: number } | null {
  const one = BOOSTER_OF_BOX[type];
  const cents = one ? usMsrpCents(one, setCode) : null;
  return one && cents != null ? { label: BOOSTER_NAME[one]!, cents } : null;
}
const BOOSTER_NAME: Partial<Record<TypeKey, string>> = { "play-booster": "Play Booster", "collector-booster": "Collector Booster", "jumpstart-booster": "Jumpstart Booster" };

/** The sets Wizards has priced, for the MSRP guide's table: set code -> its lines. */
export const MSRP_BY_SET: Readonly<Record<string, Partial<Record<TypeKey, number>>>> = BY_SET;

/** US MSRP in cents for a set product, or null when Wizards publishes none we trust. */
export function usMsrpCents(type: TypeKey, setCode: string | null): number | null {
  if (!setCode) return null;
  return BY_SET[setCode]?.[type] ?? null;
}

/** usMsrpCents() by the product type LABEL a Product row carries; null outside the US. */
export function usMsrpForCard(market: string, typeLabel: string, setCode: string | null): number | null {
  if (market !== "US") return null;
  const t = TYPE_BY_LABEL.get(typeLabel);
  return t ? usMsrpCents(t.key, setCode) : null;
}


