// Which of a listing's OPTIONS is the product its title names.
//
// A shop sells several things under one title and tells them apart in the option: "Display", "Set of 4", "Deutsch", "Opened Live",
// "Saturday 1:30pm" on a Prerelease Pack, a Secret Lair drop's "Rainbow Foil" beside its "Non-Foil". On a single card titled after
// the product it came from, the options are a card's conditions ("Near Mint Foil"). Taking the cheapest option put all of those on a
// product's page as the product.
//
// Only Shopify's feed names its options (feeds.ts). Every other listing reads as one unnamed option, which is the product itself.
//
// Rules only refuse; what is left is priced by priceOf (importer.ts). They were written against the 11,585 listings with named
// options our shops had on 2026-12-22 (DECISIONS.md), and tests/listing-options.test.ts holds the real ones. DexCompare's
// listing-options.ts is the same idea for Pokémon.
//
// Pure module (no DB, no fetch), like sealed-title.ts, whose words it shares.
import { lineSignature, setByProduct } from "./product-lines";
import type { BoosterLine } from "./sets";
import { detectSet, identify, isEnglishOption, isIdentity, LANG_NAMES, normalizeTitle, TYPE_BY_KEY, UNITS_PER_CASE, wrongCaseQuantity, type SealedIdentity, type TypeKey } from "./sealed-title";

/** What the listing's title was read as (identify). */
export type OptionProduct = Pick<SealedIdentity, "type" | "groupKey" | "set">;

export type OptionFault =
  | "card" // a single card's condition or finish: the whole listing is a card
  | "language"
  | "damaged"
  | "unsealed" // opened, or sold without its shrink wrap
  | "deposit"
  | "event" // a seat at a prerelease
  | "pickup"
  | "other"; // several of the product, or another product

// ── reading an option ────────────────────────────────────────────────────────

const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const NUMBER_WORD = new RegExp(`\\b(?:${NUMBERS.join("|")})\\b`, "g");

/**
 * An option's words in one form: lower case, accents folded, numbers in digits. Left out because they say nothing about what is
 * sold: where a loose pack came from ("(From Booster Boxes)"), a limit per customer, prices, barcodes, years, "001".
 */
function fold(option: string): string {
  return normalizeTitle(option)
    .toLowerCase()
    .replace(/[([]\s*(?:from|limit|max(?:imum)?)\b[^)\]]*[)\]]/g, " ")
    .replace(/[$€£]\s*\d[\d.,]*|\b\d+[.,]\d{2}\s*[$€£]|^\d+[.,]\d{2}$/g, " ")
    .replace(/\b(?:\d{8,}|(?:19|20)\d{2}|0\d+)\b/g, " ")
    .replace(NUMBER_WORD, (w) => String(NUMBERS.indexOf(w) + 1))
    .replace(/\s+/g, " ")
    .trim();
}

/** The option without its bracketed remarks: "Booster Box (30 Packs)" is a box. An option that is all brackets keeps its words. */
function withoutBrackets(t: string): string {
  const bare = t.replace(/[([][^)\]]*[)\]]?/g, " ").replace(/\s+/g, " ").trim();
  return /[a-z\d]/.test(bare) ? bare : t.replace(/[()[\]]/g, " ").trim();
}

// ── a card's condition ───────────────────────────────────────────────────────

// Conditions only a card has.
const CARD =
  /\b(?:light(?:ly)?|moderate(?:ly)?|heav(?:y|ily)|slightly)\s*-?\s*play(?:ed)?\b|(?:^|\/\s*)(?:lp|mp|hp|dmg|played|poor)\b|\b(?:psa|cgc|bgs|sgc)\s*-?\s*\d/;
// CardTrader's option on a card: language, condition, finish ("English / Excellent / Normal").
const CARDTRADER = /^[^/]+\/\s*(?:near mint|mint|excellent|good|poor)\s*\/\s*(?:foil\s*)?normal$/;
// "Near Mint" alone is a card's too, unless the option also says the product is sealed ("Near Mint / English / New").
const NEAR_MINT = /\bnear\s*mint\b|(?:^|\/\s*)nm\b/;
const SAYS_SEALED = /\b(?:sealed|unopened|new)\b/;
// Two shops grade their sealed Commander decks ("Near Mint / foil / Raw"); no card is titled as a Commander deck.
const GRADED_SEALED = new Set<TypeKey>(["commander-deck"]);
// A card from a Duel Deck or a Signature Spellbook, sold in its two finishes. No such product is.
const FINISH_ONLY = /^(?:non\s*-?\s*)?foil$/;
const CARD_TITLED = new Set<TypeKey>(["deck", "collection"]);

function isCard(options: string[], type: TypeKey): boolean {
  if (options.some((t) => CARD.test(t) || CARDTRADER.test(t))) return true;
  if (CARD_TITLED.has(type) && options.every((t) => FINISH_ONLY.test(t))) return true;
  return !GRADED_SEALED.has(type) && options.some((t) => NEAR_MINT.test(t)) && !options.some((t) => SAYS_SEALED.test(t));
}

// ── language ─────────────────────────────────────────────────────────────────

// A language's name anywhere, or its code where only a code stands: the whole value, in brackets, or after a dash at the end.
const LANGUAGE = new RegExp(
  `${LANG_NAMES}|(?:^|[([/]\\s*|\\s-\\s*)(?:jp|kr|cn|de|deu|ger|fr|fra|es|esp|spa|it|ita|pt|nl|pl)\\s*(?:[)\\]/]|$)`,
);
// universetcg's Final Fantasy drops: "JP Rainbow Foil / English" is the Japanese printing, whatever the language column says.
const JAPANESE_PRINT = /^jp\s/;
// Reality Fracture's set code, not French (sealed-title.ts withoutFraCode).
const FRA_CODE = /[([]\s*fra\s*[)\]]/g;

function wrongLanguage(t: string, product: OptionProduct): boolean {
  if (JAPANESE_PRINT.test(t)) return true;
  if (isEnglishOption(t)) return false;
  return LANGUAGE.test(product.set?.code === "fra" ? t.replace(FRA_CODE, " ") : t);
}

// ── condition, and what is not a sale to post ────────────────────────────────

const NO_DAMAGE = /\b(?:no|non|not|without|zero)\s*-?\s*(?:rips?|tears?|damaged?|dents?|dings?|holes?|imperfections?|wear)\b|\bundamaged\b/g;
const DAMAGED =
  /\b(?:damag(?:e|ed|es|ing)|danad[ao]s?|dano|gedamaged|beschadigt?|dent(?:ed|s)?|ding(?:ed|s)?|creas(?:e|ed|es|ing)|crushed|torn|tears?|rip(?:s|ped)?|holes?|imperfect(?:ions?)?|cosmetic|blemish(?:ed|es)?|defects?|wear|seconds|[abc]\s*-?\s*grade|[bc]\s*-?\s*(?:ware|stock)|grade\s*[abc])\b/;
const UNSEALED =
  /\bopened\b|\bopen\s*(?:box|live|on|in)\b|\blive\s*(?:break|open|rip)\w*|\bunsealed\b|\bnot\s*sealed\b|\bun-?shrink(?:ed|wrapped)?\b|\b(?:no|non|without|w\/o|sans|ohne|senza|sin)\s*-?\s*(?:the\s*)?(?:shrink\w*|wrap\w*|seal(?:ed)?|scelle|film|cello\w*|folie|pellicola|plastico|precinto|box|boite)\b|\bshrink\s*-?\s*(?:wrap\s*)?removed\b|\bbulk\b|\bcontents?\s*only\b|^box\s*only$/;
const LOOSE = /\bloose\b/;
const DEPOSIT = /\bdeposit[oe]?\b|\bacompte\b|\banzahlung\b|\bacconto\b|\bdown\s*payment\b/;
// A prerelease seat is named by its day, hour or format: "FRI 6/16 2PM", "1/30 - 6:30 - 2HG", "Friday 645pm", "2 Pack/Win".
const EVENT =
  /\bevents?\b|\b(?:entry|ticket|tournament|participation)\b|\/\s*win\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b(?!\s*morning)|\b(?:mon|tue|wed|thu|fri|sat|sun)\s+\d|\b\d{1,4}(?::\d{2})?\s*[ap]\.?m\b|\b\d{1,2}:\d{2}\b|\b2\s*hg\b|\b2\s*-?\s*headed\b/;
const PICKUP = /\bpick\s*-?\s*up\b|\bin\s*-?\s*store\b|\bclick\s*(?:&|and)\s*collect\b|\babholung\b|\britiro\b|\bretrait\b|\brecogida\b/;

// ── several of it, or something else ─────────────────────────────────────────

const BOOSTER_BOX = "booster\\s*box(?:es)?";
const BOX = "(?:booster\\s*)?box(?:es)?|boosterbox(?:en)?|cajas?|boites?";
const DISPLAY = "displays?";
const CASE = "cases?|caisses?|cartons?|inners?";
const PACK = "packs?|paquets?|sobres?|bustin[ae]|(?:einzel)?boosters?(?!\\s*(?:box|display|bundle|pack))";
const BUNDLE = "bundles?";
const KIT = "kits?";
const DECK = "decks?";
const MULTIPLES = [BOOSTER_BOX, CASE, DISPLAY, BUNDLE];

interface Shape {
  /** The product's own names. */
  own: string[];
  /** Names of other products: an option that uses one is that product. */
  not: string[];
  /** The fewest and most packs one of it holds, where that tells a box from a pack: "Boîte de 12 paquets", "36 Packs". */
  packs?: [number, number];
}

const boosterBox = (packs: [number, number]): Shape => ({ own: [BOX, DISPLAY], not: [CASE, BUNDLE, KIT, DECK], packs });
const BOOSTER_PACK: Shape = { own: [PACK], not: [BOX, CASE, DISPLAY, BUNDLE, KIT, DECK] };
const BUNDLE_BOX: Shape = { own: [BUNDLE, BOX, "fat\\s*packs?"], not: [BOOSTER_BOX, CASE, DISPLAY, KIT, DECK] };
const CASE_OF: Shape = { own: [CASE], not: [] };

const SHAPES: Record<TypeKey, Shape> = {
  "play-booster-box": boosterBox([30, 36]),
  "collector-booster-box": boosterBox([4, 12]),
  "draft-booster-box": boosterBox([24, 36]),
  "set-booster-box": boosterBox([12, 30]),
  "jumpstart-booster-box": boosterBox([18, 24]),
  "play-booster": BOOSTER_PACK,
  "collector-booster": BOOSTER_PACK,
  "draft-booster": BOOSTER_PACK,
  "set-booster": BOOSTER_PACK,
  "jumpstart-booster": BOOSTER_PACK,
  bundle: BUNDLE_BOX,
  "gift-bundle": BUNDLE_BOX,
  "special-bundle": BUNDLE_BOX,
  "commander-deck": { own: [DECK], not: MULTIPLES },
  "commander-deck-set": { own: [DECK, "sets?"], not: [BOOSTER_BOX] },
  "prerelease-pack": { own: [PACK, KIT, BOX, "pre\\s*-?\\s*releases?"], not: MULTIPLES, packs: [6, 6] },
  "draft-night": { own: [BOX, KIT, "draft\\s*nights?"], not: [...MULTIPLES, "secret\\s*lair"] },
  "scene-box": { own: [BOX, "scenes?"], not: MULTIPLES },
  starter: { own: [KIT, BOX, DECK, "collections?"], not: MULTIPLES },
  "secret-lair": { own: [BOX, DECK, "drops?|editions?"], not: MULTIPLES },
  deck: { own: [DECK, BOX, "(?:intro|theme)\\s*packs?"], not: MULTIPLES },
  collection: { own: [BOX, "collections?"], not: MULTIPLES },
  "play-booster-box-case": CASE_OF,
  "collector-booster-box-case": CASE_OF,
  "bundle-case": CASE_OF,
};
const RULES = new Map(
  Object.entries(SHAPES).map(([type, s]) => [
    type as TypeKey,
    {
      own: new RegExp(`\\b(?:${s.own.join("|")})\\b`),
      not: s.not.length ? new RegExp(`\\b(?:${s.not.join("|")})\\b`) : null,
      // "2x Booster Boxes", "4 Sleeved Booster Packs": a number, a few words, then the product's name.
      count: new RegExp(`\\b(\\d{1,3})\\s+(?:[a-z'&]+\\s+){0,4}?(?:${s.own.join("|")})\\b`, "g"),
      packs: s.packs,
    },
  ]),
);
const NAMES_CASE = new RegExp(`\\b(?:${CASE})\\b`);
const NAMES_PACK = new RegExp(`\\b(?:${PACK})\\b`);
const NAMES_UNIT = new RegExp(`\\b(?:${[BOX, DISPLAY, PACK, BUNDLE].join("|")})\\b`);

// The booster an option names. A Collector Booster under a Play Booster's title is another product.
const LINE_WORDS: Record<BoosterLine, RegExp> = {
  collector: /\bcollectors?\b/,
  play: /\bplay\b/,
  draft: /\bdraft\b/,
  set: /\bset\s*(?:boosters?|box(?:es)?|displays?)\b/,
  jumpstart: /\bjump\s*start\b/,
};
const LINES = Object.keys(LINE_WORDS) as BoosterLine[];
const LINE_OF = new Map<TypeKey, BoosterLine>();
for (const line of LINES) for (const kind of ["booster", "booster-box", "booster-box-case"]) if (`${line}-${kind}` in SHAPES) LINE_OF.set(`${line}-${kind}` as TypeKey, line);

// Several of it under one price: "Set of 4", "Both Decks", "1 of each", "All 5 Kits".
const SEVERAL =
  /\b(?:complete|full)\s*sets?\b|\bsets?\s*(?:of|van|de|von)\b|(?:^|\b\d+\s*-?\s*)set\b(?!\s*(?:booster|box|display))|\bboth\b|\bbeide\b|\bof\s*each\b|\ball\s*\d|\btwin\s*pack\b|\bpair\b|\blots?\s*of\b|^lot$/;
// The set's decks together, which is what a Commander Deck Set is.
const TOGETHER = /\b(?:complete|full)\s*set\b|\b(?:sets?|bundle|case|display|pack)\s*of\s*(?:all\s*)?\d|\bof\s*each\b|\ball\s*\d/;
// What is sold beside the product, half a box, Ravnica's Mythic Edition, a kit with prizes added.
const NOT_THIS =
  /\bhalf\b|\bacryli\w*|\btop\s*-?\s*loaders?\b|\bplay\s*-?\s*mats?\b|\bdeck\s*box(?:es)?\b|\bbinders?\b|\bcard\s*sleeves\b|\b(?:port)?folio\b|\bmythic\s*edition\b|\bpre\s*-?\s*release\s*\+/;
const GIFT = /\bgift\b/;
// The plain Bundle, offered beside the Gift Bundle ("Regular"). An option that names neither ("Preorder - 1 Per Person") is the title's.
const PLAIN_BUNDLE = /\b(?:bundles?|regular|standard|normal)\b/;

// A Secret Lair drop is printed in foil and not, two products (sealed-title.ts), and one promo card is sold with each release.
const NON_FOIL = /\bnon\s*-?\s*foil\b/;
const FOIL = /\bfoil\b|\brainbow\b/;
const PROMO_CARD = /\bpromo\s*card\b|\bfoil\s*only\b/;
// A Commander Collection comes in a regular and a premium (foil) edition.
const PREMIUM = /\bpremium\b|(?<!\bnon\s?-?\s?)\bfoil\b/;

// A pack count is what is inside, not how many are sold: "Boîte de 12 paquets", "1 pack (15 cards)", "Booster Pack (x14 Cards)".
const PACKS_INSIDE = /\b(\d{1,3})\s*(?:x\s*|-\s*)?(?:(?:play|collector|draft|set|jumpstart|booster|sealed|loose)\s+)*(?:packs?|paquets?|boosters?(?!\s*(?:box|display|bundle|pack))|sobres?|bustine)\b/g;
const CARDS_INSIDE = /\b(?:x\s*)?\d{1,3}\s*(?:cards?|cartes?|karten|cartas)\b/g;
const CASE_UNITS = /\b(\d{1,2})\s*-?\s*(?:box|display|bundle)/g;

// "Jumpstart" and "Foundations" are kinds of product as well as sets: neither says that an option is from another set.
const SETS_AND_LINES = new Set(["jmp", "fdn"]);

/** How many of the product one option sells: "Booster Pack x 5", "6x", "4 Displays", "3". 1 when it does not say. */
function howMany(t: string, count: RegExp): number {
  const found = [...t.matchAll(count), ...t.matchAll(/\b(\d{1,3})\s*x\b|\bx\s*(\d{1,3})\b|\b(\d{1,3})\s*(?:ct|count|pcs|pieces|units?|stuks?)\b|^(\d{1,3})$/g)];
  return Math.max(1, ...found.map((m) => Number(m.slice(1).find((d) => d))));
}

/** "Lifegain + Eerie (2 Decks)" beside "Lifegain": both of them. */
function joinsOthers(t: string, options: string[]): boolean {
  if (/^\+/.test(t)) return true;
  const parts = t.split(/\s*[+&]\s*|\sand\s/).filter((p) => p.length > 2);
  return parts.length > 1 && options.some((o) => o !== t && !/[+&]|\sand\s/.test(o) && parts.some((p) => o.includes(p)));
}

/** Another edition of the drop its title names. */
function otherEdition(t: string, groupKey: string): boolean {
  if (PROMO_CARD.test(t)) return true;
  const nonFoil = NON_FOIL.test(t);
  const foil = FOIL.test(t.replace(NON_FOIL, " "));
  if (nonFoil && foil) return true;
  return groupKey.split(/[|-]/).includes("nonfoil") ? foil : nonFoil;
}

function isOther(full: string, options: string[], raw: string, product: OptionProduct): boolean {
  const { type } = product;
  const rule = RULES.get(type)!;
  const line = LINE_OF.get(type);
  const isPack = SHAPES[type] === BOOSTER_PACK;
  // A pack's brackets say what is sold ("Booster Pack (Box of 30)"); a box's say what is in it ("Booster Box (30 Packs)").
  const t = isPack ? full : withoutBrackets(full);

  if (type === "commander-deck-set") return options.some((o) => TOGETHER.test(o)) ? !TOGETHER.test(full) : rule.not!.test(t);
  if (NOT_THIS.test(full)) return true;
  // The set it names, read as a title's is: "Strixhaven Draft Night" is Secrets of Strixhaven's.
  const named = detectSet(raw)?.code;
  const code = named && setByProduct(normalizeTitle(raw).toLowerCase(), named);
  if (code && product.set && code !== product.set.code && !SETS_AND_LINES.has(code)) return true;
  if (line) {
    const said = LINES.filter((l) => LINE_WORDS[l].test(t));
    if (said.length && !said.includes(line)) return true;
  }
  if (SHAPES[type] === CASE_OF) {
    if (!NAMES_CASE.test(t)) return NAMES_UNIT.test(t) || options.some((o) => NAMES_CASE.test(o));
    return wrongCaseQuantity(raw, type) || [...full.matchAll(CASE_UNITS)].some((m) => Number(m[1]) > 1 && Number(m[1]) !== UNITS_PER_CASE);
  }
  if (SEVERAL.test(full) || rule.not!.test(t) || joinsOthers(t, options)) return true;
  if (type === "secret-lair" && otherEdition(full, product.groupKey)) return true;
  if (type === "collection" && PREMIUM.test(t) && options.some((o) => !PREMIUM.test(o))) return true;
  if (type === "bundle" && GIFT.test(t)) return true;
  // The same two in a set whose special bundle has a name of its own: "Bundle" beside "Gift Bundle" is not the Beam Me Up Bundle.
  const special = (o: string) => lineSignature(o, "bundle", product.set?.code) !== null;
  if (type === "bundle" && special(full)) return true;
  // A case or several of the named one says nothing about what the option "Bundle" is.
  const besideOne = () => options.some((o) => special(o) && !NAMES_CASE.test(o) && !SEVERAL.test(o) && howMany(o, rule.count) === 1);
  if (type === "special-bundle" && !special(full) && PLAIN_BUNDLE.test(t) && besideOne()) return true;
  if (type === "gift-bundle" && !GIFT.test(t) && PLAIN_BUNDLE.test(t) && options.some((o) => GIFT.test(o))) return true;

  if (isPack) return howMany(t.replace(CARDS_INSIDE, " "), rule.count) > 1;
  const inside = [...(rule.packs ? full : t).matchAll(PACKS_INSIDE)].map((m) => Number(m[1]));
  const outside = t.replace(PACKS_INSIDE, " ").replace(/\s+/g, " ").trim();
  if (rule.packs) {
    // "Boîte de 12 paquets" is the box; "12 boosters" is twelve loose packs.
    if (inside.length > 0 && !rule.own.test(full)) return true;
    const [fewest, most] = rule.packs;
    const bare = /^\d{1,3}$/.test(t) ? [Number(t)] : inside;
    if (bare.some((n) => n >= fewest && n <= most)) return howMany(outside === t ? "" : outside, rule.count) > 1;
    if (bare.some((n) => n > 1)) return true;
  }
  return howMany(outside, rule.count) > 1 || (NAMES_PACK.test(t) && !rule.own.test(t));
}

// ── the answer ───────────────────────────────────────────────────────────────

/** What is wrong with each option as the product: sold new, sealed, in English, one at a time and by post. null when nothing is. */
export function optionFaults(titles: (string | null | undefined)[], product: OptionProduct): (OptionFault | null)[] {
  const options = titles.map((t) => (t && t !== "Default Title" ? fold(t) : ""));
  if (options.every((t) => !t)) return titles.map(() => null);
  if (isCard(options, product.type)) return titles.map(() => "card");
  return options.map((t, i) => {
    if (!t) return null;
    if (wrongLanguage(t, product)) return "language";
    if (DAMAGED.test(t.replace(NO_DAMAGE, " "))) return "damaged";
    if (UNSEALED.test(t) || (LOOSE.test(t) && SHAPES[product.type] !== BOOSTER_PACK)) return "unsealed";
    if (DEPOSIT.test(t)) return "deposit";
    if (PICKUP.test(t)) return "pickup";
    if (EVENT.test(t)) return "event";
    return isOther(t, options, titles[i]!, product) ? "other" : null;
  });
}

// ── another product under the same title ─────────────────────────────────────
//
// The box and the pack, or a drop's foil and its non-foil, are often one listing with an option for each. The option its title does not
// name belongs on its own product's page (importer.ts rowsFromReads), but only an option that names that product and nothing else.

export interface OtherProduct {
  identity: SealedIdentity;
  /** What the shop would call a listing of this alone. */
  title: string;
  /** Which of the listing's options it is. */
  options: number[];
}

const NAMES_BOX = new RegExp(`\\b(?:${BOX}|${DISPLAY})\\b`);
// Words that go with a booster, a box or a case without adding anything to it: "1x Sealed Box / English", "Single Pack".
const PLAIN_WORDS =
  /\b(?:1|x|a|the|of|per|single|individual|loose|sleeved|full|complete|whole|factory|sealed|unopened|new|normal|regular|standard|english|eng|en|magic|mtg|boosters?)\b/g;

/** One pack, box or case of the set's boosters. The line or the unit an option does not name is the title's: "Pack", "Collector". */
function boosterUnit(raw: string, product: OptionProduct, market: string | undefined): SealedIdentity | null {
  const { set } = product;
  const titleLine = LINE_OF.get(product.type);
  if (!titleLine || !set) return null;
  const t = withoutBrackets(fold(raw));
  const said = LINES.filter((l) => LINE_WORDS[l].test(t));
  if (said.length > 1) return null;
  const line = said[0] ?? titleLine;
  const titleUnit = said.length ? product.type.slice(titleLine.length + 1) : null;
  const unit = NAMES_CASE.test(t) ? "booster-box-case" : NAMES_BOX.test(t) ? "booster-box" : NAMES_PACK.test(t) ? "booster" : titleUnit;
  const type = `${line}-${unit}` as TypeKey;
  if (type === product.type || !LINE_OF.has(type)) return null;
  const left = [PACKS_INSIDE, CARDS_INSIDE, LINE_WORDS[line], new RegExp(RULES.get(type)!.own.source, "g"), PLAIN_WORDS].reduce((rest, re) => rest.replace(re, " "), t);
  const words = (text: string): string[] => text.match(/[a-z\d]+/g) ?? [];
  const setWords = words(normalizeTitle(set.name).toLowerCase());
  if (/[+&]/.test(t) || words(left).some((w) => !setWords.includes(w))) return null;
  const id = identify(`${set.name} ${TYPE_BY_KEY.get(type)!.label}`, { market });
  return isIdentity(id) && id.groupKey === `${set.code}|${type}` ? id : null;
}

// An option that names a drop's edition and nothing else: "Rainbow Foil", "Traditional Foil / English", "Foil Etched Edition".
const EDITION = /^(?:non\s*-?\s*foil|(?:(?:rainbow|traditional|galaxy|etched)\s+)?foil(?:\s+etched)?)(?:\s+edition)?(?:\s*\/\s*english)?$/;
// Printed for a few drops beside the ordinary foil.
const SPECIAL_FOIL = /\b(?:galaxy|etched)\b/;
const EDITION_IN_TITLE = /[([]?\s*\b(?:non\s*-?\s*foil|(?:(?:rainbow|traditional|galaxy|etched)\s+)?foil(?:\s+etched)?)(?:\s+edition)?\b\s*[)\]]?/gi;
const dropOf = (groupKey: string) => groupKey.split(/[|-]/).filter((w) => w !== "foil" && w !== "nonfoil").join(" ");

/** The Secret Lair drop its title names, in the edition the option names. */
function otherDropEdition(raw: string, options: string[], title: string, product: OptionProduct, market: string | undefined): { identity: SealedIdentity; title: string } | null {
  const t = fold(raw);
  if (product.type !== "secret-lair" || !EDITION.test(t)) return null;
  if (SPECIAL_FOIL.test(t) && options.some((o) => EDITION.test(o) && FOIL.test(o) && !NON_FOIL.test(o) && !SPECIAL_FOIL.test(o))) return null;
  const drop = title.replace(EDITION_IN_TITLE, " ").replace(/\s+/g, " ").replace(/[\s:–—|-]+$/, "");
  const name = `${drop} - ${raw.split("/")[0].replace(/\bedition\b/i, "").trim()} Edition`;
  const id = identify(name, { market });
  return isIdentity(id) && id.groupKey !== product.groupKey && dropOf(id.groupKey) === dropOf(product.groupKey) ? { identity: id, title: name } : null;
}

/** The other products a listing sells, by its options. Every one passes the rules above as the product it is. */
export function otherProducts(titles: (string | null | undefined)[], title: string, product: OptionProduct, market?: string): OtherProduct[] {
  const faults = optionFaults(titles, product);
  if (faults.every((f) => !f || f === "card")) return [];
  const options = titles.map((t) => (t ? fold(t) : ""));
  const found = new Map<string, OtherProduct>();
  titles.forEach((raw, i) => {
    if (!raw || !faults[i]) return;
    const unit = boosterUnit(raw, product, market);
    const other = unit ? { identity: unit, title: unit.name } : otherDropEdition(raw, options, title, product, market);
    if (!other || optionFaults([raw], other.identity)[0]) return;
    const seen = found.get(other.identity.groupKey);
    if (seen) seen.options.push(i);
    else found.set(other.identity.groupKey, { ...other, options: [i] });
  });
  return [...found.values()];
}
