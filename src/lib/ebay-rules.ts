// Which eBay listings are NOT one new unit of a sealed Magic product: shared by the importer (ebay-normalise.ts, ebay-sweep.ts) and the
// website's read path (ebay-read.ts drops a stored row that today's rules refuse). Pure; imports only the title rules and the
// set list, so the route's chain stays free of the importer's modules (tests/ebay-api.test.ts).
import { ANTHOLOGY_DECK } from "./product-lines";
import { normalizeTitle, wrongCaseQuantity, type TypeKey } from "./sealed-title";
import { SETS } from "./sets";

const CASE_TYPES = new Set<TypeKey>(["play-booster-box-case", "collector-booster-box-case", "bundle-case"]);
const BOX_TYPES = new Set<TypeKey>(["play-booster-box", "collector-booster-box", "draft-booster-box", "set-booster-box", "jumpstart-booster-box"]);
const PACK_TYPES = new Set<TypeKey>(["play-booster", "collector-booster", "draft-booster", "set-booster", "jumpstart-booster"]);

const foldTitle = (t: string) => normalizeTitle(t).toLowerCase();

// eBay's own condition of a listing, in the words of every site we read. Not new, or a graded card: one card in a slab, whatever its title
// says. "Ungraded" ("Nicht bewertet"), "Unspecified" and "New without tags" stay: sellers of sealed packs and drops pick them because eBay's
// card category offers little else.
const NOT_NEW = /\b(?:used|pre-?owned|open(?:ed)?\s*box|new\s*other|like\s*new|very\s*good|good|acceptable|refurb\w*|neuwertig|sonstige|gebraucht|occasion|usato|usado|gebruikt|tweedehands|for\s*parts)\b|^(?:graded|bewertet|gradee?|valutata|gradata|gecategoriseerd)\b/;

/** Does eBay's condition say the listing is not new, or a graded card? (The sweep, the per-product searches and the read path all ask.) */
export function notNewCondition(condition: string | null | undefined): boolean {
  return !!condition && NOT_NEW.test(foldTitle(condition));
}

/**
 * Listings never handed to a product (the catalogue sweep AND the per-product searches), on top of what identify() refuses (tested
 * on the accent-folded title): several units ("Lot", "Full Set", "All 4", "x3"), part of a product ("Box Only", "No Packs",
 * "Missing Promo"), a variant left to chance ("Random", "You Choose"), opened or damaged product, a single card pulled from one
 * (a collector number, a grade, "Pulled From"), and other languages' editions.
 */
const LISTING_REJECT = new RegExp(
  [
    "\\b(?:full|complete|whole)\\s+set\\b|\\ball\\s+(?:[2-9]|two|three|four|five|six)\\b|\\b(?:bundle|lot)\\s+of\\b|\\blots?\\b|\\bbulk\\b",
    // the contents of a product, not the product
    "\\b(?:pulled|taken)\\s+from\\b|\\bfrom\\s+(?:an?\\s+|the\\s+)?(?:[\\w'&-]+\\s+){0,6}?(?:booster\\s+box(?:es)?|display|bundles?|collector\\s+box|prerelease\\s+(?:pack|kit))\\b|\\b\\d{1,4}\\s*/\\s*\\d{2,4}\\b|#\\s?\\d{1,4}\\b",
    "\\b(?:missing|without|w/o|removed|incomplete|partial|contents)\\b|\\b(?:box|packaging|lands?|tokens?|promos?|cards?|dice|spindown|card\\s+box|art\\s+cards?|wrappers?)\\s+only\\b|\\bonly\\s+(?:the\\s+)?(?:box|promo|lands?|tokens?)\\b|\\bno\\s+(?:packs?|boosters?|promos?|cards?)\\b|\\bempty\\b",
    "\\brandom\\b|\\bassorted\\b|\\bvariation\\b|\\bchosen\\b|\\bvarious\\b|\\bmystery\\b|\\byou\\s+choose\\b|\\bchoose\\s+(?:your|one|from|between)\\b|\\bpick\\s+(?:your|one|from)\\b|\\bu\\s*-?\\s*pick\\b|\\byour\\s+choice\\b",
    "\\bdamage[ds]?\\b|\\bcrushed\\b|\\btorn\\b|\\btears?\\b|\\bdents?\\b|\\bdinged\\b|\\bdings?\\b|\\bresealed\\b|\\bunsealed\\b|(?<!never\\s)(?<!not\\s)\\bopen(?:n?ed)?\\b|\\brepack\\w*|\\bbreaks?\\b|\\bproxy\\b|\\bproxies\\b",
    // a single card or a grade
    "\\b(?:psa|bgs|cgc|sgc|ace)\\s*\\d{1,2}(?:[.,]\\d)?\\b|\\bgrad(?:ed|e)?\\s*\\d|\\bslab\\w*\\b|\\b(?:nm|lp|mp|hp|near\\s+mint)\\b|\\b(?:borderless|extended\\s+art|showcase|serialized)\\b(?!.*\\b(?:secret\\s+lair|commander\\s+deck)\\b)",
    // several units: "4x", "x3", "(2)", "two boxes"
    "\\b(?:[2-9]|1\\d)\\s*x\\b(?!\\s*(?:play|collector|set|draft)?\\s*boosters?\\b)|\\bx\\s*(?:[2-9]|1\\d)\\b(?!\\s*(?:play|collector|set|draft)?\\s*boosters?\\b)|\\(\\s*[2-9]\\s*\\)|\\b(?:two|three|four|five|six)\\s+(?:booster\\s+)?(?:boxes|bundles|decks|displays)\\b",
    // another language's edition
    "\\b(?:japanese|japan|jpn|jp|german|deutsch\\w*|french|francais|italian|italiano|spanish|espanol|korean|chinese|russian|portuguese)\\b|\\((?:de|fr|it|es|jp|ru|pt)\\)|\\b(?:spiel|sammler)\\s*-?\\s*booster\\b|\\bportugies\\w*|\\binfinis\\b|\\bjenseits\\s+des\\b|^(?!.*\\b(?:englisch\\w*|english|eng|en)\\b).*\\beinsteiger\\w*",
    // one thing out of the box: "Card Bundle", an "Ultimate Bonus Card", a bundle's "Land Pack", a "Pack Fresh" or "Track Foil" single, a
    // "Deadpool Card (Foil)", "Unbreakable Formation Magic: Secret Lair Drop Series" (how one card is listed), a collector's number ("Anger
    // 0296"; not Warhammer 40,000's, nor a seller's stock number, "X-072")
    "(?<!trading\\s)(?<!game\\s)\\bcard\\s+bundle\\b|\\bbundle\\s+card\\b|\\bultimate\\s+bonus\\s+card\\b|\\bland\\s+pack\\b|\\bpack\\s*-?\\s*fresh\\b|\\btrack(?:ed)?\\s+foil\\b|\\bcard\\s*\\(\\s*(?:non[\\s-]*)?foil\\s*\\)|\\bmagic:?\\s+secret\\s+lair\\s+drop\\s+series\\s*$|(?<![a-z]-)(?<!\\b40[,. ]?)\\b0\\d{2,3}\\b",
    // a counterfeit that says so, ten "bags", "2 ×", an empty shop display; opened on a stream, never posted sealed
    "\\bfan\\s*-?\\s*made\\b|\\bfake\\b|\\breplica\\b|\\b(?:home|hand)\\s*-?\\s*made\\b|\\bnot\\s+(?:authentic|genuine|official|real)\\b|\\b\\d+\\s+bags?\\b|\\b[2-9]\\s*×|\\bstore\\s+display\\b|\\blive\\s+only\\b|\\brip\\s+live\\b|\\brip\\s*(?:and|n|&)\\s*ship\\b",
    // 2026-12-22, the wrong listings that opened a price table: a deck without its box ("Commander Deck only (outerbox not included)", "SEALED
    // DECK NO BOX"; "Shades Not Included" is a drop), worn ("Tinker Time READ - 99%"), the seller's warning to read on ("(READ!)"), a card
    // picked from a drop ("Phyrexian Faves Selection"), the card whose name is "Deadpool, Trading Card", and another game (SolForge Fusion)
    "\\bdecks?\\s+only\\b|\\b(?:outer\\s*)?box\\s+not\\s+included\\b|\\bno\\s+(?:outer\\s*)?box\\b|\\b\\d{2}\\s*%|\\(\\s*read\\s*!*\\s*\\)|\\bread\\s*!|\\bselection\\b|\\bdeadpool,?\\s+trading\\s+card\\b|\\bsolforge\\b",
    // not a product: a sample, an omega, a box topper, a ticket, a sleeve, a protector, a playmat
    "\\bsample\\b|\\bomega\\b|\\bbox\\s*topper\\b|\\btickets?\\b|\\bsleeves?\\b|\\bprotectors?\\b|\\bacrylic\\b|\\bplay\\s*mats?\\b|\\bdeck\\s*box\\b(?!\\s*(?:and|&|\\+))",
  ].join("|"),
  "i",
);

// A listing that names two DIFFERENT sets is a mixed lot or another set's product ("Bloomburrow & Duskmourn Play Booster Box").
// Longest names first, so "Dominaria United" is one set, not Dominaria and another; "Jumpstart" is left out, being also a product
// word ("Marvel Super Heroes Jumpstart Booster Box").
const SET_RES: { code: string; re: RegExp }[] = SETS.filter((x) => x.code !== "jmp")
  .slice()
  .sort((a, b) => b.name.length - a.name.length)
  .map((x) => {
    const name = foldTitle(x.name)
      .split(/[\s:,.'\-]+/)
      .filter(Boolean)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s:,.'\\-]*");
    return { code: x.code, re: new RegExp([`\\b${name}\\b`, ...(x.aliases ?? [])].map((r) => `(?:${r})`).join("|"), "gi") };
  });
// Magic's worlds. One beside a set's name says where the set plays ("Lost Caverns of Ixalan", "Neon Dynasty (Kamigawa)"); two make the listing
// a choice of packs ("Magic the Gathering Booster - Horizons Innistrad Ikoria Core Phyrexia MTG DE EN", which stood on Ikoria's page).
const WORLDS = /\b(?:innistrad|phyrexia|zendikar|ravnica|theros|eldraine|kamigawa|kaladesh|amonkhet|ixalan)\b/gi;
function namesTwoSets(t: string): boolean {
  const codes = new Set<string>();
  let rest = t;
  for (const { code, re } of SET_RES) {
    if (!new RegExp(re.source, "i").test(rest)) continue;
    codes.add(code);
    rest = rest.replace(re, " ");
  }
  return codes.size >= 2 || (codes.size === 1 && new Set((rest.match(WORLDS) ?? []).map((w) => w.toLowerCase())).size >= 2);
}

/** Is this listing refused whatever product it is for (LISTING_REJECT, two sets named, on the accent-folded title)? */
export function refusedListing(title: string): boolean {
  const t = foldTitle(title);
  return LISTING_REJECT.test(t) || namesTwoSets(t);
}

// A booster pack product is ONE pack: "5 Play Boosters", "Booster Pack x10", "(10 Packs)", "Packs" are lots of it.
const SEVERAL_PACKS = /\b(?:[2-9]|[1-9]\d)\s*(?:x\s*)?(?:play\s+|collector\s+|set\s+|draft\s+)?(?:booster\s+)?(?:packs?|boosters)\b|\(\s*\d+\s*packs?\s*\)|\bpacks\b|\bboosters\b|\bx\s*\d+\b|\b\d+\s*x\b/i;
// "Play Booster Box with acrylic case": one item in a protector, not the case of boxes.
const WITH_A_CASE = /(?:\bw\/|\bwith\b|\bin\b|\+|\band\b|\bplus\b)\s*(?:an?\s+)?(?:acrylic|protective|magnetic|plastic|hard)?\s*(?:case|protector)\b|\b(?:acrylic|protective|magnetic)\s+case\b/i;
// A box "Case Fresh" is one box from a case, not the case.
const CASE_FRESH = /\bcase[\s-]*fresh\b|\bfresh\s+(?:from|out\s+of)\s+(?:a\s+)?case\b|\bfrom\s+(?:an?\s+)?(?:sealed\s+)?case\b/i;

/** Is this listing, read as `type`, not one unit of that type: a multi-pack lot of a pack, a "case fresh" box for a case, one booster for a box? */
export function refusedForType(title: string, type: TypeKey): boolean {
  const t = foldTitle(title);
  // "Set of 4" is the set's Commander decks together, a product of its own; on any other page it is several units.
  if (type !== "commander-deck-set" && /\bset\s+of\b/.test(t)) return true;
  if (PACK_TYPES.has(type) && SEVERAL_PACKS.test(t)) return true;
  // "PRERELEASE PACK (PACK OF 15)", "PLAY BOOSTER (PACK OF 36)": a shop's display of them. "Pack of 15 Cards" is one pack.
  if ((PACK_TYPES.has(type) || type === "prerelease-pack") && /\(\s*pack\s+of\s+\d+\s*\)/.test(t)) return true;
  // A single pack is never a box, a display or a bundle ("box fresh" is a pack), nor a deck with a pack in it ("Final Fantasy VI Magic Deck -
  // 100 Cards with Collector Booster Pack"). A Jumpstart booster is half a deck, and is sold as one ("Jumpstart Booster Individual Decks").
  if (PACK_TYPES.has(type) && (/\b(?:display|bundle)\b|\bbox\b(?!\s*fresh)/.test(t))) return true;
  if (PACK_TYPES.has(type) && type !== "jumpstart-booster" && /\bdecks?\b/.test(t)) return true;
  if (CASE_TYPES.has(type) && (CASE_FRESH.test(t) || WITH_A_CASE.test(t))) return true;
  // A case is six boxes (or bundles): a "Case of 4", a 120-pack sleeved case or a 24-box master case is another product (visitor feedback 2026-11-07).
  if (CASE_TYPES.has(type) && wrongCaseQuantity(title, type)) return true;
  // Sleeved boosters are single retail packs: never a box.
  if (BOX_TYPES.has(type) && /\bsleeved\b/.test(t)) return true;
  // A box is a box or a display: "36 Play Boosters" are loose packs.
  if (BOX_TYPES.has(type) && !/\b(?:box|boxes|display|displays)\b/.test(t)) return true;
  // "36 Play Boosters (loose, from a box)": the packs, not the box.
  if (BOX_TYPES.has(type) && /\bloose\b/.test(t)) return true;
  // Half a box: "Ikoria Draft Booster Box Set 18 Count" at US$121.69, where the box of 36 is US$279.99. A Jumpstart box does hold 18.
  if (type === "draft-booster-box" && /\bhalf\s+(?:a\s+)?box\b|\b18\s*-?\s*(?:count|ct|packs?|boosters?)\b/.test(t)) return true;
  // A Collector Booster Box page takes no Play Booster Box and the reverse; a Play/Draft/Set box no Collector one.
  if (type === "collector-booster-box" && !/\bcollector/.test(t)) return true;
  if ((type === "play-booster-box" || type === "draft-booster-box" || type === "set-booster-box") && /\bcollector/.test(t)) return true;
  if (type === "collector-booster" && !/\bcollector/.test(t)) return true;
  if ((type === "play-booster" || type === "draft-booster" || type === "set-booster") && /\bcollector/.test(t)) return true;
  // A Bundle page takes no Gift Bundle, and no Commander deck "bundle".
  if (type === "bundle" && /\bgift\b|\bcommander\b|\bdecks?\b/.test(t)) return true;
  if (type === "gift-bundle" && !/\bgift\b/.test(t)) return true;
  // One deck out of a Commander Anthology ("Breed Lethality Commander Anthology Sealed Deck", US$209.95; the box of four is US$399.99).
  if (type === "deck" && ANTHOLOGY_DECK.test(t)) return true;
  // A Commander deck page takes the deck: not its Collector's Edition (or the reverse), not the set of decks.
  if (type === "commander-deck") {
    if (/\bdecks\b/.test(t)) return true;
  }
  return false;
}
