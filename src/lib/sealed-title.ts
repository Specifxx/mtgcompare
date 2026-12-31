// Store title → Magic: The Gathering sealed product identity.
//
// Every price on the site passes through identify(). It answers three questions about a store's product title, in order, and
// refuses rather than guesses:
//
//   1. Is this English Magic SEALED product? (not a single, a graded slab, an accessory, another game, another language, a
//      store-made bundle, an event ticket or a damaged box)
//   2. What type of product is it? (Play Booster Box, Collector Booster Box, Bundle, Commander Deck, …)
//   3. Which product is it, across stores? (the groupKey)
//
// Wrongly merging two products is worse than failing to merge them: a merge puts a $30 product's price on a $150 product's page
// as its "cheapest". So identity is strict. Set products ("Bloomburrow Play Booster Box") are identified by set + type and dropped
// when the set can't be read. Everything else (Commander decks, Secret Lair drops, Scene Boxes, Prerelease Packs, …) is identified
// by type + set + the distinctive words in its title (the deck's or drop's name), so two stores' wordings merge and two different
// decks never do.
//
// A bare "Booster Box" is read through the set's booster lines (sets.ts `boosters`): a 2024+ set's is its Play Booster Box, a
// 2018 set's its Draft Booster Box, and a 2020–2023 set (sold in Draft AND Set Boosters) leaves it ambiguous, so it is refused.
//
// Pure module (no DB, no fetch) so it is unit-tested directly (tests/sealed-title.test.ts) and shared by the importer and the
// store probe.
import { dropSignature, dropText, giftIsNamedBundle, isFoilDrop, lineSignature, sameProduct, setByProduct } from "./product-lines";
import { SETS, type BoosterLine, type MtgSet } from "./sets";

// ── product types ────────────────────────────────────────────────────────────

export type TypeKey =
  | "play-booster-box"
  | "collector-booster-box"
  | "draft-booster-box"
  | "set-booster-box"
  | "jumpstart-booster-box"
  | "bundle"
  | "gift-bundle"
  | "special-bundle"
  | "commander-deck"
  | "commander-deck-set"
  | "prerelease-pack"
  | "draft-night"
  | "scene-box"
  | "starter"
  | "secret-lair"
  | "play-booster"
  | "collector-booster"
  | "draft-booster"
  | "set-booster"
  | "jumpstart-booster"
  | "deck"
  | "collection"
  | "play-booster-box-case"
  | "collector-booster-box-case"
  | "bundle-case";

export interface ProductTypeInfo {
  key: TypeKey;
  label: string; // singular, as it reads in a product name
  plural: string; // for headings and category pages
  slug: string; // URL segment for /<region>/type/<slug>
  // "set": one product per set (identity = set + type).
  // "multi": several products per set (identity also needs the title's words).
  kind: "set" | "multi";
  // Lowest believable price, in US cents, converted per market (FLOOR_FX). A listing below it is a deposit variant, a single card
  // or a mis-listing.
  floorUsdCents: number;
}

export const PRODUCT_TYPES: ProductTypeInfo[] = [
  { key: "play-booster-box", label: "Play Booster Box", plural: "Play Booster Boxes", slug: "play-booster-boxes", kind: "set", floorUsdCents: 7000 },
  { key: "collector-booster-box", label: "Collector Booster Box", plural: "Collector Booster Boxes", slug: "collector-booster-boxes", kind: "set", floorUsdCents: 12000 },
  { key: "draft-booster-box", label: "Draft Booster Box", plural: "Draft Booster Boxes", slug: "draft-booster-boxes", kind: "set", floorUsdCents: 6000 },
  { key: "set-booster-box", label: "Set Booster Box", plural: "Set Booster Boxes", slug: "set-booster-boxes", kind: "set", floorUsdCents: 6000 },
  { key: "jumpstart-booster-box", label: "Jumpstart Booster Box", plural: "Jumpstart Booster Boxes", slug: "jumpstart-booster-boxes", kind: "set", floorUsdCents: 5000 },
  { key: "bundle", label: "Bundle", plural: "Bundles", slug: "bundles", kind: "set", floorUsdCents: 2500 },
  { key: "gift-bundle", label: "Gift Bundle", plural: "Gift Bundles", slug: "gift-bundles", kind: "set", floorUsdCents: 4000 },
  { key: "special-bundle", label: "Special Bundle", plural: "Special Bundles", slug: "special-bundles", kind: "multi", floorUsdCents: 3000 },
  { key: "commander-deck", label: "Commander Deck", plural: "Commander Decks", slug: "commander-decks", kind: "multi", floorUsdCents: 2500 },
  { key: "commander-deck-set", label: "Commander Deck Set", plural: "Commander Deck Sets", slug: "commander-deck-sets", kind: "set", floorUsdCents: 10000 },
  { key: "prerelease-pack", label: "Prerelease Pack", plural: "Prerelease Packs", slug: "prerelease-packs", kind: "multi", floorUsdCents: 1800 },
  { key: "draft-night", label: "Draft Night", plural: "Draft Night Boxes", slug: "draft-night", kind: "set", floorUsdCents: 6000 },
  { key: "scene-box", label: "Scene Box", plural: "Scene Boxes", slug: "scene-boxes", kind: "multi", floorUsdCents: 2500 },
  { key: "starter", label: "Starter Kit", plural: "Starter Kits & Beginner Boxes", slug: "starter-kits", kind: "multi", floorUsdCents: 1000 },
  { key: "secret-lair", label: "Secret Lair Drop", plural: "Secret Lair Drops", slug: "secret-lair", kind: "multi", floorUsdCents: 2000 },
  { key: "play-booster", label: "Play Booster Pack", plural: "Play Booster Packs", slug: "play-booster-packs", kind: "set", floorUsdCents: 300 },
  { key: "collector-booster", label: "Collector Booster Pack", plural: "Collector Booster Packs", slug: "collector-booster-packs", kind: "set", floorUsdCents: 1000 },
  { key: "draft-booster", label: "Draft Booster Pack", plural: "Draft Booster Packs", slug: "draft-booster-packs", kind: "set", floorUsdCents: 250 },
  { key: "set-booster", label: "Set Booster Pack", plural: "Set Booster Packs", slug: "set-booster-packs", kind: "set", floorUsdCents: 300 },
  { key: "jumpstart-booster", label: "Jumpstart Booster Pack", plural: "Jumpstart Booster Packs", slug: "jumpstart-booster-packs", kind: "set", floorUsdCents: 300 },
  { key: "deck", label: "Deck", plural: "Decks (Challenger, Duel, Starter)", slug: "decks", kind: "multi", floorUsdCents: 1000 },
  { key: "collection", label: "Collection", plural: "Collections & Gift Boxes", slug: "collections", kind: "multi", floorUsdCents: 1500 },
  { key: "play-booster-box-case", label: "Play Booster Box Case", plural: "Play Booster Box Cases", slug: "play-booster-box-cases", kind: "set", floorUsdCents: 40000 },
  { key: "collector-booster-box-case", label: "Collector Booster Box Case", plural: "Collector Booster Box Cases", slug: "collector-booster-box-cases", kind: "set", floorUsdCents: 60000 },
  { key: "bundle-case", label: "Bundle Case", plural: "Bundle Cases", slug: "bundle-cases", kind: "set", floorUsdCents: 15000 },
];

export const TYPE_BY_KEY = new Map(PRODUCT_TYPES.map((t) => [t.key, t]));
export const TYPE_BY_SLUG = new Map(PRODUCT_TYPES.map((t) => [t.slug, t]));
export const TYPE_BY_LABEL = new Map(PRODUCT_TYPES.map((t) => [t.label, t]));

/** Display order: the order PRODUCT_TYPES is written in (chase products first). */
export function typeRank(label: string): number {
  const i = PRODUCT_TYPES.findIndex((t) => t.label === label);
  return i < 0 ? 99 : i;
}

// Rough units-per-USD, used ONLY to scale the per-type price floors into each market's currency, and to size up a marketplace
// ask against other markets' prices (roughUsdCents, the importer's placeholder check). Never used to show a price: every price on
// the site is the store's own, in the store's own currency.
const FLOOR_FX: Record<string, number> = { AU: 1.5, NZ: 1.65, US: 1, UK: 0.78, CA: 1.37, EU: 0.9, SG: 1.3 };

export function floorCents(type: TypeKey, market: string): number {
  const t = TYPE_BY_KEY.get(type);
  if (!t) return 0;
  return Math.round(t.floorUsdCents * (FLOOR_FX[market] ?? 1));
}

// How much of TCGplayer's market price a listing must ask to be believed (importer.ts believableFloor), for the kinds a single card or a part
// is not titled as. A pair of Commander decks keeps more: one of the two alone costs up to three quarters of the pair.
export const MARKET_FLOOR_SHARE: Partial<Record<TypeKey, number>> = {
  "scene-box": 0.6,
  "commander-deck": 0.6,
  deck: 0.6,
  bundle: 0.6,
  "prerelease-pack": 0.6,
  starter: 0.6,
  "commander-deck-set": 0.8,
};

/**
 * The floor for a list of prices the import has let in (deals, price per pack, the alert feed's deals), by the type's label. None for the
 * kinds the import judges product by product (MARKET_FLOOR_SHARE): a price under the type's guess is one it checked there, and to ask the guess
 * again would drop the cheapest products of all. 0 for a type we don't know.
 */
export function listFloorCents(typeLabel: string, market: string): number {
  const t = TYPE_BY_LABEL.get(typeLabel);
  return t && !MARKET_FLOOR_SHARE[t.key] ? floorCents(t.key, market) : 0;
}

/** A price in a market's currency, very roughly in US cents. For comparisons only, never for display. */
export function roughUsdCents(cents: number, market: string): number {
  return cents / (FLOOR_FX[market] ?? 1);
}

/** The inverse: US cents in a market's currency, very roughly. For thresholds only (the eBay import's eligibility), never for display. */
export function fromRoughUsdCents(usdCents: number, market: string): number {
  return usdCents * (FLOOR_FX[market] ?? 1);
}

// ── normalisation ────────────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", ndash: "–", mdash: "—", eacute: "é", rsquo: "’", lsquo: "‘" };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Working form: entities decoded, accents and ligatures folded (Æther → Aether), dashes and quotes unified. */
export function normalizeTitle(title: string): string {
  return decodeEntities(title)
    .replace(/Æ/g, "Ae")
    .replace(/æ/g, "ae")
    // Trademark marks go BEFORE NFKD, which turns "™" into the letters "TM" glued to the word ("Trek™" -> "TrekTM", no set).
    .replace(/[™℠®©]/g, " ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‐-―]/g, " - ")
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// ── gates ────────────────────────────────────────────────────────────────────

const MAGIC_WORD = /\bmagic\b|\bmtg\b|\bwizards\s*of\s*the\s*coast\b/i;
// Product words only Magic uses: a title carrying one is Magic whatever collection it sits in.
const MAGIC_PRODUCT = /\b(?:play|collector'?s?|set|draft|jumpstart)\s*boosters?\b|\bcommander\s*decks?\b|\bsecret\s*lair\b|\bdraft\s*night\b|\bscene\s*box\b/i;

// Other games, always: a title naming one is never Magic. (2026-12-22: Lorcana's Rise of the Floodborn starters at US$13, a UVS deck and
// a Final Fantasy TCG pack, "Memories of Life", were on Magic pages.)
const OTHER_GAME =
  /\b(?:pokemon|pkmn|ptcg|one\s*piece|lorcana|yu-?gi-?oh|digimon|dragon\s*ball|flesh\s*(?:and|&)\s*blood|riftbound|league\s*of\s*legends|star\s*wars\s*(?:unlimited|destiny)|weiss\s*schwarz|union\s*arena|gundam|sorcery\s*(?:contested|tcg)|metazoo|grand\s*archive|battle\s*spirits|cardfight|vanguard|shadowverse|altered\s*tcg|altered[\s:–-]+(?:beyond\s*the\s*gates|trial\s*by\s*frost)|hololive|rush\s*of\s*ikorr|keyforge|universus|duel\s*masters|marvel\s*(?:champions|snap)|fftcg|opus\s*[ivxl\d]+|topps|panini|upper\s*deck|nba|nfl|nhl|mlb|ufc|wwe|rise\s*of\s*the\s*floodborn|cyberpunk\s*tcg|uvs|memories\s*of\s*life)\b/i;
// Universes Beyond names that are ALSO other games: the Final Fantasy TCG, The Lord of the Rings LCG. Refused only when the title
// says it is that game and names nothing of Magic's.
const OTHER_GAME_UB = /\bfinal\s*fantasy\s*(?:tcg|trading\s*card\s*game)\b|\blord\s*of\s*the\s*rings\s*(?:lcg|living\s*card\s*game|(?:the\s*)?card\s*game)\b/i;

// The language named in English, French, German, Italian, Spanish or Dutch, or a bracketed code. Magic sells every set in up to
// eleven languages and stores list them side by side ("The Hobbit - Play Booster Pack - French").
export const LANG_NAMES =
  "\\b(?:japanese|japaneses|japan|jpn|jpns|jap|japonais|japonaise|japanisch\\w*|giapponese|japones|japans|japanse" +
  "|korean|kor|coreen|coreenne|koreanisch\\w*|coreano|koreaans" +
  "|chinese|chn|chs|cht|chinois|chinoise|chinesisch\\w*|cinese|chino|chinees|simplified|traditional\\s*chinese|mandarin" +
  "|russian|russe|russisch\\w*|russo|ruso" +
  "|german|deutsch\\w*|allemand|tedesco|aleman|duits" +
  "|french|francais|francaise|franzosisch\\w*|francese|frances|frans" +
  "|italian|italiano|italiana|italienisch\\w*|italien|italiaans" +
  "|spanish|espanol|castellano|spanisch\\w*|espagnol|spagnolo|spaans" +
  "|portuguese|portugues|brazilian|dutch|nederlands|polish|polski)\\b";
const FOREIGN = new RegExp(
  [
    // CJK / Cyrillic script anywhere.
    "[\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af\\u0400-\\u04ff]",
    LANG_NAMES,
    // A language code in brackets, or after a dash at the end: "(JP)", "[DE]", "- FR".
    "[(\\[]\\s*(?:jp|jpn|jap|kr|kor|cn|cs|ct|ru|de|ger|deu|fr|fra|fre|it|ita|es|esp|spa|sp|pt|ptbr|nl|pl)\\s*[)\\]]",
    "\\s-\\s*(?:jp|jpn|jap|kr|cn|ru|de|fr|it|es|pt|nl|pl)\\s*$",
    // A bilingual print: "Commander Decks (DE/EN)", "Commander Deck Seal the Deal (ENG/ITA)" is the two-language product, not the
    // English one.
    "[(\\[]\\s*(?:de|ger|deu|fr|fra|it|ita|es|esp|spa|pt|nl|pl|jp)\\s*/\\s*eng?\\s*[)\\]]|[(\\[]\\s*eng?\\s*/\\s*(?:de|ger|deu|fr|fra|it|ita|es|esp|spa|pt|nl|pl|jp)\\s*[)\\]]",
    "\\s(?:jp|jpn|jap|kr|cn|ru|de|fr|pt|nl|pl|ita|ger|deu|fra|fre|spa|esp|sp)\\s*$",
    // 2026-12-22, the wrong-cheapest check: a code in front or in the middle ("ES - Magic: The Gathering - Aetherdrift - Booster",
    // "MTG - DE - Star Trek Bundle", "FINAL FANTASY - FR - Display 30 boosters"), France's "VF" (its "VO" is the English print), and
    // Italy's "ITA" or "IT" without the English beside it ("Pre-Release: ... ITA (bianco)", "Starter Kit Deck IT").
    "^\\s*(?:de|fr|it|es|pt|nl|pl|jp)\\s+-\\s",
    "\\s-\\s*(?:de|fr|it|es|pt|nl|pl|jp)\\s*-\\s",
    "\\bvf\\b",
    "(?<!\\beng?\\s*[/\\\\|&+]\\s*)\\bita\\b(?!\\s*[/\\\\|&+]\\s*eng?\\b)",
    "\\b(?:deck|kit)\\s+it\\s*$",
    // Other languages' product words: a German "Spiel-Booster", a French "Booster de jeu", an Italian "busta", a Spanish "sobre".
    // Italian Commander deck names (2026-11-20, luckydice): "Flotta della Federazione", "Furia Klingon", "Noi Siamo i Borg",
    // "Squadra di Sbarco" are the Italian prints of the Star Trek decks, sold beside the English ones.
    "\\b(?:della|flotta|furia|noi\\s*siamo|squadra\\s*di)\\b",
    "\\b(?:spiel\\s*-?\\s*booster|sammler\\s*-?\\s*(?:booster|display)|szenen\\s*-?\\s*box|sammelkartenspiel|vorpremiere|booster\\s*de\\s*(?:jeu|collection|extension)|boite\\s*de|coffret|busta|buste|bustine|mazzo|mazzi|sobres?\\s*de|caja\\s*de|mazo|verzamel\\w*)\\b",
    // 2026-11-22 audit of one-store pages: Italian "Mondi Altrove" (Universes Beyond) and Croatian "Kutija za pocetnike" (the
    // Beginner Box), each a print in that language sold beside the English one. Never "Karten": German stores list English packs
    // as "Play Booster (14 Karten) - Englisch".
    "\\b(?:altrove|kutija)\\b",
    // 2026-12-22: the Prerelease Pack in French, Spanish and Italian ("Pack d'Avant-Premiere", "Pack Presentacion", "Present Pack"),
    // read as one Play Booster and shown on the pack's page at 26.95 to 40 euros. Never "Savant" (whole words only).
    // Shortened too: "Magic – Star Trek: Pack d’AP" (boutiqueludik).
    "\\b(?:avant\\s*-?\\s*premiere|presentacion|present\\s*pack|anteprima|(?:pack|kit)\\s*(?:d'\\s*)?ap)\\b",
    // A flag is the language of the print: "Display de 30 boosters - MTG: MARVEL'S SPIDER-MAN 🇫🇷" (lemantcg, 169.90 euros on the English box's
    // page; 2026-12-22).
    "🇫🇷|🇩🇪|🇮🇹|🇪🇸|🇵🇹|🇯🇵|🇰🇷|🇨🇳|🇷🇺",
  ].join("|"),
  "i",
);

// "FRA" is French, and it is also Reality Fracture's set code (2026-12-22): the shops that write TCGplayer's code behind every title
// ("Reality Fracture - Play Booster Display [FRA]": Black Vault, PunkOuter, about 15 more) were missing from every page of that set.
// Square brackets are only ever the set's code. Round ones are read as the code too ("Play Booster Pack - Reality Fracture (FRA)"),
// but not in Europe or Canada, where a shop may mean the French print. "- FRA" at the end stays French (planeswalkers.gr).
const FRA_CODE_SQUARE = /\[\s*FRA\s*\]/g;
const FRA_CODE_ANY = /\[\s*FRA\s*\]|\(\s*FRA\s*\)/g;
function withoutFraCode(t: string, market: string | undefined): string {
  if (!/\breality\s*fracture\b/i.test(t)) return t;
  return t.replace(market && market !== "EU" && market !== "CA" ? FRA_CODE_ANY : FRA_CODE_SQUARE, " ");
}

// Singles, slabs and anything that isn't a factory-sealed product. Also a product that was sealed and isn't quite any more ("no
// shrink", "box wear", "minor damage"), an event ticket, a box topper, a sample or omega pack, a store's break or repack ("*BREAK* Magic the
// Gathering: Final Fantasy Play Booster Pack", opened on the shop's stream; "Limit Break" is a deck).
const NOT_SEALED =
  /\b(?:psa|cgc|bgs|beckett|sgc|graded|slab|slabbed)\b|\bgem\s*mint\b|\bsingles\b|\bsingle\s*cards?\b|\bnear\s*mint\b|\blightly\s*played\b|\b(?:nm|lp|mp|hp)\b(?!\s*-?\s*\d)|\b\d{1,4}\s*\/\s*\d{2,4}\b|#\s*\d{1,4}\b|\bproxy\b|\bproxies\b|\b(?:pre\s*-?\s*release|buy\s*-?\s*a\s*-?\s*box|bundle|launch|store\s*championship|stamped)\s*promos?\b|\bgathering\s*single\b|\b(?:moderately|heavily|slightly)\s*played\b|\bsp\+|\bpromo\s*packs?\b|\bbox\s*toppers?\b|\bsample\s*packs?\b|\bomega\b|\btickets?\b|\b(?:event|tournament)\s*entry\b|\bentry\s*fee\b|\bregistration\b|\bunshrink(?:ed)?\b|\bno\s*shrink\b|\bloose\s*wrap\b|\bbox\s*(?:wear|damage)\b|\bout\s*of\s*box\b|\buncut\s*sheet\b|\bimperfections?\b|\bminor\s*damage\b|\bopened\b|\bempty\b|\bbox\s*only\b|\bcase\s*only\b|\bwrappers?\b|\bdamaged\b|\bdented\b|\bcrushed\b|\b(?:torn|creased|ripped|pre\s*-?\s*owned)\b|\bsmall\s*tear\b|\bdent\b|\bresealed\b|\brepack(?:ed|s)?\b|\bmystery\s*(?:box|bag|pack|bundle)\b|\blucky\s*(?:dip|bag|box)\b|\bgrab\s*bag\b|\bcustom\b|\bconsignment\b|\blive\s*break\b|\b(?:box|case|group|pack)\s*breaks?\b|\brip\s*(?:&|and)\s*ship\b|\bvalue\s*(?:lot|box|pack|bundle)\b|\binstant\s*collection\b|\bcodes?\b|\bonline\s*code\b|\bdigital\s*(?:code|copy)\b|\barena\s*code\b|\bmtgo\b|^\W*break\b/i;

// A single card, by the way card shops write its number: "Mind Flayer, the Shadow (SLD-340) [Secret Lair Drop]", "Opt - ... Beginner Box
// (Common) [BFDN-512]", "Damnation (121) - Secret Lair Drop (SLD)" (2026-12-22: US$20 to US$71 cards priced as sealed drops). A shelf code
// has spaces round its dash and stays: "Purr Majesty [SLD - 33]", "[SLD - 2025]". So does a count at the end: "Pre-Release Pack (15)".
// Also "Wolverine, Best There Is - Secret Lair Drop (Rainbow Foil) - 1737", "Deadpool, Trading Card (7129) … [Secret Lair Drop Series]" and
// "Silver Overlord Foil - Secret Lair Drop Series M 10 Magic the Gathering Card" (overtimesportscards). And a card shop's "Card [Set]": "Swarmyard
// (2588) [Secret Lair Drop Series]", "Seething Song [Secret Lair Drop Series]" (forgottenpathgames, hairyt). A drop's own title says Secret Lair
// in front of that too (cardsnmo's "Secret Lair Drop: Sheldon's Spellbook - … [Secret Lair Drop Series]").
const CARD_NUMBER =
  /[([]\s*(?!\d+-)[A-Z0-9]{3,5}-(?!(?:19|20)\d\d\b)\d{1,4}[a-z]?\s*[)\]]|\(\s*\d{1,4}\s*\)\s*-\s*(?:Secret\s*Lair|Duel\s*Decks|From\s*the\s*Vault|Signature\s*Spellbook|Commander\s*Collection)\b|\bSecret\s*Lair\b.*\s-\s*(?!(?:19|20)\d\d\s*$)\d{3,4}\s*$|\bTrading\s*Card\s*\(\s*\d{1,4}\s*\)|\s[CURM]\s\d{2,4}\b.*\bMagic\s*the\s*Gathering\s*Card\b|^(?!.*\bSecret\s*Lair\b.*\[).*\[\s*Secret\s*Lair\s*(?:Drop\s*Series|Showdown|x\s*MSCHF[^\]]*)\]\s*$/;

// Accessories and merchandise: a title naming one of these is never the sealed product itself ("Bloomburrow Bundle Sleeves" is
// sleeves; "Pre Release Playmat" is a playmat).
const ACCESSORY =
  /\bsleev(?:es|ing)\b|\bdeck\s*shields?\b|\bdeck\s*(?:box|boxes|case|vault|protectors?)\b|\bultra\s*pro\b|\bdragon\s*shield\b|\bultimate\s*guard\b|\bgamegenic\b|\bgamermats?\b|\bbcw\b|\balcove\b|\bflip\s*box\b|\bcard\s*(?:case|holder|protectors?|saver)\b|\bplaque\b|\btop\s*-?\s*loaders?\b|\bplay\s*-?\s*mats?\b|\bportfolio\b|\bbinders?\b|\balbums?\b|\bstorage\b|\bacrylic\b|\bprotectors?\b|\bmagnetic\b|\buv\s*(?:case|protection|resistant)\b|\bdisplay\s*(?:stand|frame)\b|\bcarry(?:ing)?\s*case\b|\bdice\b|\bd20\b|\bspindown\b|\blife\s*counters?\b|\bwall\s*scroll\b|\bposters?\b|\bart\s*prints?\b|\btoken\s*sets?\b|\bbeadle\b|\bplush(?:ie)?s?\b|\bfunko\b|\blego\b|\bkeychains?\b|\blanyards?\b|\bbackpacks?\b|\bt-?\s*shirts?\b|\bhoodie\b|\bmug\b|\bpuzzle\b|\bfigur(?:e|es|ine|ines)\b|\bnovel\b|\bbook\b|\bstickers?\b|\bbooster\s*box\s*protector\b/i;

// Store-made multiples and lots ("Theme Deck 60 Cartes Ensemble de 2", "PACK DE 4"): priced for several units, so never comparable with one. "Commander Deck - Set of 5" and
// TCGplayer's "Commander Decks [Set of 5]" are the set's Commander Deck Set, read before this gate. A "Display Master Case" is several cases
// (limitbreakcards' Final Fantasy one is US$45,000 beside a Case at US$11,995).
const MULTIPLE =
  /\b(?:[2-6]|two|three|four|five|six)\s*-?\s*(?:booster\s*)?packs?\s*bundles?\b|\(\s*pair\s*\)|\bpairs?\b|\bone\s*of\s*each\b|\bset\s*of\s*all\b|\bdisplay\s*of\s*\d|\b(?:set|bundle|lot)\s*of\s*(?:[2-9]|[1-9]\d|two|three|four|five|six)\b|\b(?:set|lot|ensemble|pack)\s*de\s*(?:[2-9]|[1-9]\d)\b|\blots?\s*of\b|\bbundle\s*deal\b|\bcombo\b|\bmaster\s*case\b|\bmulti\s*-?\s*pack\b|\bmazos\s*sueltos\b|\bbulk\b|\bjob\s*lot\b|\b(?:complete|full)\s*(?:set|collection)\b|^\s*[2-9]\d?\s*x\b|\bx\s*[2-9]\d?\s*\)?\s*$|[([]\s*[2-9]\d?\s*x\s*[)\]]|[([]\s*x\s*[2-9]\d?\s*[)\]]|\b(?:[2-9]|[1-9]\d)\s*x\s*(?:play|collector|set|draft)?\s*(?:booster\s*)?(?:packs?|boxes|bundles?|decks?)\b|\b(?:[2-9]|1\d)\s*(?:booster\s*)?packs?\s*per\s*sleeve\b|\bdeluxe\b|\bbundle\s*(?:&|and|\+)\s*(?:collector|play)\b|\s\+\s|(?<!\bcases?\s{0,3})[([]\s*[2-9]\d?\s*(?:boxes|bundles)\s*[)\]]/i;

// A set's two Theme or Planeswalker Decks together: "Theme Deck Set (2 Decks)", "Planeswalker Deck Set", "Four Pre-Constructed Theme Deck Lot".
const DECK_LOT = /\bdecks?\s*(?:set|lot)\b|\(\s*[2-9]\s*decks?\s*\)/i;

// A single card's treatment ("Sheoldred (Borderless)", "Extended Art Foil"): never on a sealed title, except a Secret Lair drop's or a
// Collector's Edition deck's, which name the foil they are printed in.
const SINGLE_TREATMENT = /\b(?:borderless|extended\s*art|showcase|full\s*art|retro\s*frame|serialized|step\s*-?\s*and\s*-?\s*compleat)\b/i;
const TREATMENT_OK = /\bsecret\s*lair\b|\bcommander\s*decks?\b|\bcollector'?s?\s*edition\b|\bscene\s*box\b/i;

// A code at the very end of the title, whatever " | " segment it sits in: "Foundations Commander Deck - Ingenieria Aplicada | Mazo
// Commander MTG - ES" (2026-12-22; its English twin ends in "- EN"). stripFiller drops that segment, so this reads the whole title.
const LAST_CODE = /\s-\s*(?:jp|jpn|jap|kr|cn|ru|de|ger|deu|fr|fra|fre|it|ita|es|esp|spa|sp|pt|nl|pl|vf)\s*$/i;

// A code in capitals straight behind the product's word, with nothing or a mark after it: "Teenage Mutant Ninja Turtles Bundle DE (SEALED)"
// (pushdichtcg, 79.99 euros on the English Bundle's page), "Play Booster DE +…", "Prerelease Pack IT", "Magic MTG FR – Kit AP" (2026-12-22).
// Capitals only and never before another word: "ARTE DE PRISMARI" and "PACK DE 4" are Spanish for "of", and in "Bundle EN/DE" (engelfuss) the
// language is an option of the listing.
const PRODUCT_WORD_CODE = /\b(?:bundle|boosters?|pack|deck|box|display|kit|mtg)\s+(de|fr|it|es)\b(?!\s*[a-z\d\\/|&])/i;
function codeBehind(title: string): boolean {
  const code = PRODUCT_WORD_CODE.exec(title)?.[1];
  return !!code && code === code.toUpperCase();
}

// A set or a deck by its name in another language is the print in that language, unless the title says English: "Magic - Commander Deck: I
// Segreti di Strixhaven - Spirito di Archeorocca", "Duskmourn: Haus des Schreckens Commander Deck Blutzoll", "Challenger Deck 2022 Standard –
// Piétinement de Gruul". None has a word FOREIGN reads, and each had a page of its own or stood on the English product's (2026-12-22).
const LOCAL_NAME = new RegExp(
  "\\b(?:" +
    [
      // Sets.
      "haus\\s*des\\s*schreckens|casa\\s*degli\\s*orrori|versunkene\\s*reich|royaume\\s*des\\s*profondeurs|jenseits\\s*des\\s*multiversums|univers\\s*infinis",
      "(?:secrets|segreti|secretos|geheimnisse)\\s*(?:de|di|von)\\s*strixhaven|scuola\\s*dei\\s*maghi|leyenda\\s*de\\s*aang|dernier\\s*maitre\\s*de\\s*l'?\\s*air|herr\\s*der\\s*elemente",
      "dracotempesta|trone\\s*d'?\\s*eldraine|invasion\\s*des\\s*machines|terre\\s*du\\s*milieu|lorwyn\\s*eclips(?:e|ado)|outlaws\\s*von|mord\\s*in\\s*karlov|edition\\s*de\\s*base|realite\\s*fracturee",
      // A French box: "Ravnica Remastered : Boite Booster Draft (36)" (goodiesstore, whose page says "Langue : Français"; its English boxes
      // end in "(Ang)").
      "boites?\\s*(?:de\\s*)?boosters?",
      // German decks.
      "blutzoll|unendliche\\s*bestrafung|schreckmoment|wunderwirkerin|meistgesucht|schwerer\\s*diebstahl|bluhende\\s*wuste|zauberkanonade|uber\\s*alles|sammeln|obsiegt|fantastischen",
      "kampfbereite|wissenschaft|mutantengefahr|kreative\\s*energie|magie\\s*der\\s*morgenrote|ave,?\\s*caesar",
      // Italian, Spanish and French ones.
      "ave,?\\s*cesare|uniti|trionfa|fantastici|per\\s*sempre|agguerriti|scienza|abissi|nell'\\s*acqua|reggimento|chiudi\\s*l'\\s*affare|archeorocca|germoglioscuro|pennargento|senza\\s*limiti|talento\\s*di",
      "reinado|horda\\s*espantosa|ingenieria|llamada\\s*angelical|arrollasaur[iou]*s?|arte\\s*de\\s*prismari|sin\\s*limites?|sapientium|plumargentum|perjudicadora|reforjado",
      "controle\\s*de|pietinement|vampires?\\s*de\\s*rakdos|mono\\s*-?\\s*blanc",
    ].join("|") +
    ")\\b",
  "i",
);

// "Display de boosters de jeu" is French for a Play Booster box: the French print, unless the shop says it is the English one
// ("Display 30 Boosters de Jeu ... Reality Fracture - Anglais", hikarudistribution; 2026-12-22).
const FRENCH_PLAY_BOOSTERS = /\bboosters\s*de\s*jeu\b/i;

/** "36 Booster Packs" is a lot of loose packs unless the title names the box, bundle or kit that holds them. */
function countedPacks(t: string): boolean {
  const s = t.toLowerCase();
  if (!/\b(?:[2-9]|[1-9]\d)\s*(?:x\s*)?(?:play|collector'?s?|set|draft|jumpstart)?\s*(?:booster\s*)?packs?\b|\b(?:[2-9]|[1-9]\d)\s*(?:play|collector|set|draft)\s*boosters\b/.test(s)) return false;
  return !/\bbox\b|\bdisplay\b|\bbundle\b|\bkit\b|\bnight\b|\bpre\s*-?\s*release\b|\bcase\b|\bcollection\b/.test(s);
}

// Two or more packs, or decks, under one price: "Jumpstart Booster 2-Pack" (15 shops, US$9.95 beside a US$5 pack), "Play Booster LEO x3
// PACK", "Theme Deck 2-Pack", "Jumpstart 2-Booster Pack", "Play Booster 3er-Pack" (2026-12-22). For a pack or a deck only: a box, a bundle
// or a kit says how many packs are inside it.
const PACK_LOT = /\bx\s*[2-9]\s*-?\s*packs?\b|\b[2-9]\s*-?\s*packs?\b|\b[2-9]\s*er\s*-?\s*pack\b|\b[2-9]-booster\b/i;
const soldSingly = (type: TypeKey) => type === "deck" || type.endsWith("-booster");

// A shop's own combination under a set's name (2026-12-22, each on a page among the set's real bundles): its theme or Planeswalker decks
// together, "2x Play 1x Collector Bundle", "Play Booster Bundle (6ct)", thehallofheroes' "[EARLY BIRD]" pre-order bundles (AU$317 to 1,499) and
// cashcardsunlimited's Christmas ones. By name, so that the next bundle Wizards makes still gets a page.
const STORE_BUNDLE =
  /\b(?:theme|planeswalker|challenger|starter)\s*(?:decks?|boosters?)\s*bundle\b|\b\d\s*x\s*(?:play|collector)\b.*\bbundle\b|\bbundle\s*\(\s*\d+\s*ct\s*\)|\bearly\s*bird\b|\bjingle\s*bells\b|\bborg\s*the\s*halls\b|\bchristmas\s*(?:captain|king)\b|\bcrazy\s*nights\b|\bscenic\s*holiday\b|\bkling-?\s*on-?\s*a\s*shelf\b|\bstocking\s*stuffers?\b|\bmega\s*bundle\b/i;

// Final Fantasy's and Spider-Man's Scene Boxes sold together as a "Scene Bundle": on the plain Bundle's page, and a "Scene Bundle Sealed Case of Four"
// at US$209.99 was the cheapest case of Bundles beside C$822 (thegamestore, 2026-12-31). thehallofheroes' "Mega Bundle" (AU$1,399) is its own mix.
const SCENE_BUNDLE = /\bscene\s*(?:box(?:es)?\s*)?bundle\b/;

// The German print of a bundle: "The Hobbit Bundle- DE - MTG", "Star Trek Bundle DE Booster" (eBay, 2026-12-23). Only where "DE"
// stands alone: "BUNDLE DE MARVEL" is Spanish for "of".
const GERMAN_BUNDLE = /\b(?:Bundle|BUNDLE)\s*[-–:|(\[]*\s*DE\s*(?:[-–|)\]]|$|Boosters?\b)/;

// Several Prerelease Packs under one price: axionnow's "Bumper Pack (12 x Prerelease Packs & 24 Play Boosters)" and "Party Pack", "x15 Prerelease
// Pack" (C$999.99), "(All 5 Colleges)", "Box 15 Pezzi", "Set da 5", "Buy 4 Kits, Get 1 FREE", "(+2 Prize Boosters)" (2026-12-22).
const PRERELEASE_LOT = /\bbumper\b|\bparty\s*(?:pack|bundle)\b|\ball\s*(?:5|five)\b|\bset\s*da\s*\d\b|\b\d{1,2}\s*pezzi\b|\bx\s*1\d\b|\bbuy\s*\d\b|\+\s*\d\s*prize\s*boosters?\b/i;

const RETAIL_EDITION = /\bcostco\b|\bsam'?s\s*club\b|\bwalmart\b|\btarget\s*exclusive\b|\bgamestop\b|\bbest\s*buy\b|\bretail\s*exclusive\b|\bamazon\s*exclusive\b/i;

// ── set detection ────────────────────────────────────────────────────────────

interface SetMatcher {
  set: MtgSet;
  re: RegExp;
  len: number;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Between the words of a set name: spaces, colons, dashes, commas, apostrophes, or nothing ("MiddleEarth", "Spider Man").
const SEP = "[\\s:,.'\\-]*";

/** A set name as a pattern: "The Brothers' War" matches "Brothers War", "Brothers' War" and "The Brothers' War". */
function nameRe(name: string): string {
  const words = normalizeTitle(name)
    .toLowerCase()
    .split(/[\s:,.'\-]+/)
    .filter(Boolean);
  const lead = words[0] === "the" ? "(?:the" + SEP + ")?" : "";
  const body = (words[0] === "the" ? words.slice(1) : words).map((w) => (w === "&" ? "(?:&|and)" : escapeRe(w))).join(SEP);
  return `\\b${lead}${body}\\b`;
}

let MATCHERS: SetMatcher[] | null = null;

function matchers(): SetMatcher[] {
  if (MATCHERS) return MATCHERS;
  const out: SetMatcher[] = [];
  for (const set of SETS) {
    const sources = [set.pattern ?? nameRe(set.name), ...(set.aliases ?? []), ...(set.shortNames ?? []).map(nameRe)];
    out.push({ set, re: new RegExp(sources.map((s) => `(?:${s})`).join("|"), "i"), len: set.name.length });
  }
  // Longest name first, so "Secrets of Strixhaven" beats "Strixhaven" and "Modern Horizons 3" beats "Modern Horizons".
  out.sort((a, b) => b.len - a.len);
  MATCHERS = out;
  return out;
}

/** The set a title names, or null. Secret Lair titles name other properties ("Secret Lair x Final Fantasy"), so they never carry a set. */
export function detectSet(title: string): MtgSet | null {
  const t = normalizeTitle(title);
  if (/\bsecret\s*lair\b/i.test(t) && !/\bbundle\b/i.test(t)) return null;
  for (const s of matchers()) if (s.re.test(t)) return s.set;
  return null;
}

/** The set a title's product is from: the one it names, unless the product's own name says another (lib/product-lines.ts). */
function setOf(title: string): MtgSet | null {
  // A theme deck of 2006's Time Spiral is called "Reality Fracture", the name of the 2026 set (facetofacegames, 2026-12-31).
  if (/\btime\s*spiral\b(?!\s*remastered).*\btheme\s*deck\b/i.test(title)) return null;
  const set = detectSet(title);
  const code = setByProduct(normalizeTitle(title).toLowerCase(), set?.code);
  return code === set?.code ? set : (SETS.find((s) => s.code === code) ?? set);
}

// ── classification ───────────────────────────────────────────────────────────

type Line = BoosterLine;

// Also "Play Boosters Box" (teamcardgame, allyoucanplay), "Play Booster Pack Box", "Play Booster-Box", "Booster: Box", "Play Booster Full Box",
// "Play Booster Sealed Box", "Box Collector: …", "*Sealed box of boosters*" and a French shop's "Boite Booster collector (12) (Ang)", each
// read as one pack until 2026-12-22.
const BOX_WORD =
  /\bboosters?\s*(?:packs?\s*)?[-:]?\s*(?:(?:full|sealed)\s*)?(?:box(?:es)?|displays?)\b|\bbox\s*of\s*boosters\b|\bboites?\s*(?:de\s*)?boosters?\b|\bdisplay\s*box\b|\bbox\s*collector\b|\b(?:play|collector'?s?|set|draft|jumpstart)\s*(?:box|display)\b/;
const PACK_WORD = /\bboosters?\b|\bbooster\s*packs?\b|\bpacks?\b/;
// A Spanish shop's box of an English print: "Play Booster 30 Sobres Star Trek" (pokemillon, 159.90 euros on the single pack's page),
// "Caja Play Booster" (2026-12-22). "Sobre" alone is one pack, and "caja de" / "sobres de" are the Spanish print (FOREIGN).
const SPANISH_BOX = /\bcaja\b|\b(?:1[2-9]|[2-9]\d)\s*sobres\b/;

/**
 * Which booster line a title names, or, when it names none, the set's only one. "vague" when the title names none and the set was
 * sold in two (2020–2023 sets: Draft and Set Boosters), or names one the set never had. null: not a booster product at all.
 */
function boosterLine(t: string, set: MtgSet | null): Line | "vague" {
  const lines = set?.boosters;
  let named: Line | null = null;
  // "Collector-boosterbox" (bescards) and "Collector Single Booster" (baruzcard, thecombatcompany) stood on the Play Booster's pages (2026-12-22).
  if (/\bcollector'?s?\s*-?\s*(?:single\s*)?(?:booster|box|display|pack)/.test(t)) named = "collector";
  // "Booster Collector" is the French and Italian order of the words: "Booster Collector - Marvel Super Heroes" at 38.99 euros was on the
  // Play Booster Pack's page, "Display 12 boosters Collector" of Nauctis at 329.98 on the Play Booster Box's (2026-12-23). Never beside
  // another line: "Play Booster Display (1 Booster Collector)" is the Play box.
  // So are "Box Collector: Lorwyn Eclipsed (12 Booster)" (mazeek) and "The Hobbit Booster Pack [Collector's Edition]" (tabletcg).
  else if (/\b(?:boosters?|box)\s*collector\b|\bcollector\s*\d+\s*-?\s*box\s*booster\b|\bcollector'?s?\s*edition\b/.test(t) && !/\bplay\b|\bdraft\b|\bset[\s-]*booster|\bjump\s*start\b/.test(t)) named = "collector";
  else if (/\bjump\s*start\b/.test(t) && !(lines && lines.length === 1 && lines[0] === "jumpstart")) named = "jumpstart";
  else if (/\bplay\s*(?:booster|box|display|pack)/.test(t)) named = "play";
  else if (/\bdraft\s*(?:booster|box|display|pack)/.test(t)) named = "draft";
  else if (/\bset\s*(?:booster|box|display)/.test(t)) named = "set";
  // Jumpstart boosters are their own product whatever else the set sold.
  if (named) return !set || named === "jumpstart" || (lines && lines.includes(named)) ? named : "vague";
  // No set: the type is still a booster product, and identify() refuses it as "no-set".
  if (!set) return "play";
  if (!lines) return "vague";
  const main = lines.filter((l) => l !== "collector" && (lines.length === 1 || l !== "jumpstart"));
  return main.length === 1 ? main[0] : "vague";
}

const BOX_OF: Record<Line, TypeKey> = {
  play: "play-booster-box",
  collector: "collector-booster-box",
  draft: "draft-booster-box",
  set: "set-booster-box",
  jumpstart: "jumpstart-booster-box",
};
const PACK_OF: Record<Line, TypeKey> = {
  play: "play-booster",
  collector: "collector-booster",
  draft: "draft-booster",
  set: "set-booster",
  jumpstart: "jumpstart-booster",
};

// ─── A case's quantity (visitor feedback 2026-11-07, an eBay seller) ──────────────
// A Magic case is SIX units: six Play or Collector Booster Boxes (180 or 216 Play Boosters, 72 Collector Boosters), six Bundles. A
// "Sleeved Play Booster Case" is 120 retail sleeved packs, a "Case of 4" is four boxes: other products, two-thirds of the price, which
// ranked as the case's cheapest offer "26% below the median". Read only where a title says it outright: "6x", "x6", "case of 6",
// "6 Boxes" / "6 Displays" / "6 Bundles" (plural, so a set's own number, "Modern Horizons 3 Bundle Case", is never a count), "6-Box",
// and a case-sized pack count ("120 Packs"; a per-box "36 Packs Each" and a stray "6x Boosters" are left alone).
export const UNITS_PER_CASE = 6;
const CASE_PACKS: Partial<Record<TypeKey, readonly number[]>> = {
  "play-booster-box-case": [180, 216],
  "collector-booster-box-case": [72],
};
const CASE_UNIT_COUNT = /(?<![\d.])\b(\d{1,2})\s*x\b(?!\s*\d)|\bx\s*(\d{1,2})\b|\bcase\s+(?:of|da|de|von|mit)\s+(\d{1,2})\b|(?<![\d.])\b(\d{1,2})\s*(?:x\s*)?(?:(?:play|collector|draft|set)\s+)?(?:booster\s+)?(?:boxes|displays|bundles)\b|\b(\d{1,2})-(?:box|display|bundle)\b/g;
const CASE_PACK_COUNT = /\b(\d{2,3})\s*(?:x\s*)?(?:(?:sleeved|play|collector|draft|set)\s+)*(?:booster\s*)?(?:packs?|boosters)\b/g;

/**
 * Does this title, read as a case `type`, state a quantity that is not a case's: another unit count ("Case of 4", "24x Collector Booster
 * Box" master case), a case-sized pack count that is not this case's ("120 Packs"), or sleeved packs? Only refuses; silence passes.
 */
export function wrongCaseQuantity(title: string, type: TypeKey): boolean {
  if (type !== "play-booster-box-case" && type !== "collector-booster-box-case" && type !== "bundle-case") return false;
  const t = normalizeTitle(title).toLowerCase();
  if (/\bsleeved\b/.test(t)) return true;
  for (const m of t.matchAll(CASE_UNIT_COUNT)) {
    const n = Number(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
    if (n > 1 && n !== UNITS_PER_CASE) return true;
  }
  const packs = CASE_PACKS[type];
  if (packs) {
    for (const m of t.matchAll(CASE_PACK_COUNT)) {
      const n = Number(m[1]);
      if (n >= 40 && !packs.includes(n)) return true;
    }
  }
  return false;
}

// "Commander Bundle", "Commander's Gift Bundle", "Bundle Commander" (2026-12-22). For Avatar: The Last Airbender it is Wizards' own
// Commander's Bundle (nine Play Boosters, a Collector Booster and Commander staples; US$109.99 list price, 2026-12-22 read of draftsim),
// which 37 listings from US$125 to C$274 put on the plain Bundle's page. Never "Bundle Commander Masters", a set's name.
const COMMANDER_BUNDLE = /\bcommander'?s?\s*(?:gift\s*)?bundle\b|\bbundle\s*commander\b(?!\s*(?:masters|legends|anthology))/;

/** The product type a title describes, "vague" when it is a booster product of an unreadable line, or null when it isn't one we compare. */
function classifyIn(title: string, set: MtgSet | null): TypeKey | "vague" | null {
  const t = normalizeTitle(title).toLowerCase();
  const caseWord = /\bcases?\b/.test(t) && !/\bdeck\s*case\b/.test(t);

  if (/\bsecret\s*lair\b/.test(t) && !/\bbundle\b/.test(t)) return caseWord ? null : "secret-lair";
  if (/\bdraft\s*night\b/.test(t)) return caseWord ? null : "draft-night";
  if (/\bscene\s*box(?:es)?\b/.test(t)) return caseWord || /\bdisplay\b/.test(t) ? null : "scene-box";
  if (/\bpre\s*-?\s*release\b/.test(t)) return caseWord || /\bdisplay\b/.test(t) ? null : "prerelease-pack";

  // "MTG - Commander - Pack of 4 - FINAL FANTASY - EN" (outpostbrussels) and "PACK COMMANDER (5) – SECRETS OF STRIXHAVEN – INGLÉS" (topdeck) are
  // the set's decks together, and were read as one Play Booster (2026-12-22).
  if (/\bcommander\s*(?:-\s*)?pack\s*of\s*[2-9]\b|\bpack\s*commander\s*\(\s*[2-9]\s*\)/.test(t)) return caseWord || /\bcollector'?s?\b|\bpremium\b/.test(t) ? null : "commander-deck-set";
  // "Commander Pack" with no count is never a booster: the shop's own page of "Secretos de Strixhaven: Commander Pack" (donmazo, €225) says
  // five decks, and it stood on the Play Booster Pack's page (2026-12-23). How many decks another shop means is not in the title.
  if (/\bcommander\s*packs?\b/.test(t)) return null;

  // Commander: a deck, the set's decks together ("Set of 5", "[Set of 4]", "All 4 Decks"), never a display or case of decks.
  if (/\bcommander\s*decks?\b|\bcommander\s*20\d\d\s*decks?\b|\bcommander\s*(?:-\s*)?(?:precon|pre-?constructed)\b/.test(t)) {
    // The set's decks together, however a store says it: "Set of 4", "Display of 4", "(1 of each)", a distributor's "Carton",
    // "Commander Deck Set" (a bare "Carton" is refused below). Read before the display refusal: a "display of 4" Commander decks is the four decks.
    // "(LIMIT 1 OF EACH)" is a purchase limit, not the four decks (gatorscardden's US$109.99 Fallout deck, 2026-12-22).
    const together = /\b(?:display|set)\s*of\s*(?:[2-9]|two|three|four|five)\b|(?<!\blimit(?:ed)?\s*(?:to\s*)?)\b(?:1|one)\s*of\s*each\b|\bset\s*of\s*all\b|\bcommander\s*decks?\s*set\b|\b[2-9]er\s*-?\s*set\b/.test(t) || (/\bfoundations\b/.test(t) && /\bstarter\s*commander\b/.test(t) && /\b(?:5|five)[\s-]*decks?\s*set\b/.test(t));
    if (caseWord || (/\bdisplay\b/.test(t) && !together)) return null;
    // A bare "Carton" is not read as the four decks: one store's "Star Trek Commander Deck Carton" is priced as a single deck
    // ($69.99, 2026-10-26), so it may be one deck picked from a carton. Only "1 of each" / "set of" says it is the set.
    if (/\bcarton\b/.test(t) && !together) return null;
    if (together || /\bset\s*of\s*(?:[2-9]|two|three|four|five)\b|\ball\s*(?:[2-9]|four|five)\b|\bset\s*\(\s*alle\s*(?:[2-9]|vier)\s*decks\s*\)|\bcomplete\s*set\b|\bdecks\s*bundle\b/.test(t)) {
      // The four Collector's or Premium Edition decks together are not the set's Commander Deck Set: one key per set holds only the
      // regular decks (2026-11-21: retrogamerbros's "Premium Commander Deck - Set of 4", GBP318.95, sat on the GBP159 set's page).
      // Nor "Collector Commander Deck Set of 4" (2026-12-22: A$800 to A$1,000 on the page of Marvel's normal four, 12 listings).
      return /\bcollector'?s?\b|\bpremium\b/.test(t) ? null : "commander-deck-set";
    }
    // "Foundations Starter Commander Deck" is how some stores write the Foundations Commander Deck (same five decks, same US$30;
    // Miniature Market, Alpha Omega, elemental; 2026-11-29 audit). Every other set's Starter Commander Deck stays a Deck.
    return /\bstarter\s*commander\b/.test(t) && !/\bfoundations\b/.test(t) && set?.code !== "fdn" ? "deck" : "commander-deck";
  }

  // Bundles. The Fat Pack is the Bundle's old name. "Gift Bundle" is its own product; a bundle with a name of its own (Codex,
  // Nightmare, Beam Me Up, Chocobo, Secret Lair Bundle) is a special bundle, decided by identify() from the title's words.
  if (SCENE_BUNDLE.test(t)) return null;
  if (/\bbundles?\b|\bfat\s*packs?\b/.test(t)) {
    const commander = COMMANDER_BUNDLE.test(t);
    // A case of a set's named bundle is not the case of its plain one ("Secret Lair Bundle Case", US$534 beside US$223; 2026-12-22).
    if (caseWord) return commander || /\bgift\b/.test(t) || lineSignature(t, "bundle", set?.code) || wrongCaseQuantity(title, "bundle-case") ? null : "bundle-case";
    if (/\bdisplay\b/.test(t)) return null;
    // Avatar's Commander's Bundle is a product of its own, and Avatar has no Gift Bundle: identify() names it from the title.
    if (set?.code === "tla") return "bundle";
    // Any other set's "Commander Bundle" is its Commander decks sold together; the Premium or Collector's ones are not that product.
    if (commander) return /\bcollector'?s?\b|\bpremium\b/.test(t) ? null : "commander-deck-set";
    // Warhammer 40,000 came as four decks and Collector Boosters: its "Bundles" are Games Workshop's paint sets (mysterymtg, US$12.75).
    if (set?.code === "40k") return null;
    // "Geschenk-Bundle", "Bundle Gift Ed.", "Bundle Gift (Ang)", "Gift Edition Bundle" (2026-12-22). In a set whose one special bundle Wizards
    // calls something else, a "Gift Bundle" is that one, and identify() names it.
    const gift = /\b(?:gift|geschenk)\s*-?\s*bundle\b|\bbundle\s*[-:]?\s*\(?\s*gift\b|\bgift\s*ed(?:ition)?\b/.test(t);
    return gift && !giftIsNamedBundle(set?.code) ? "gift-bundle" : "bundle";
  }

  if (/\bbeginner'?s?\s*box\b|\bstarter\s*(?:kit|collection|set)\b|\bwelcome\s*(?:deck|booster)\b/.test(t)) return caseWord ? null : "starter";
  if (/\bchallenger\s*decks?\b|\bduel\s*decks?\b|\bplaneswalker\s*decks?\b|\bstarter\s*decks?\b|\bgame\s*night\b|\bintro\s*packs?\b|\btheme\s*decks?\b|\bplanechase\b|\barchenemy\b|\bcommander\s*anthology\b/.test(t)) {
    return caseWord || /\bdisplay\b/.test(t) ? null : "deck";
  }
  if (/\bcommander\s*collection\b|\bsignature\s*spellbook\b|\bfrom\s*the\s*vault\b|\bspellbook\b/.test(t)) return caseWord ? null : "collection";

  // Variant boxes with their own contents: never the set's box. Nor (2026-12-22) Ravnica's Mythic Edition (US$280 on the Draft Booster
  // Box's page), a Theme Booster (35 cards of one colour, 2018 to 2020; TCGplayer's display of them was the cheapest "Draft Booster Box" of
  // five sets), a Prerelease's Seeded Booster, or the sample of a Collector Booster, two cards, that comes with a Commander deck ("SAMPLE
  // COLLECTOR'S BOOSTER PACK", C$19.99 where the next shop asks C$99.99).
  if (/\bspecial\s*edition\b|\bvip\b|\bhalf\s*(?:box|display)\b|\bmini\s*(?:box|display)\b|\bsample[rs]?\b|\bmythic\s*edition\b|\b(?:theme|seeded)\s*boosters?\b/.test(t)) return null;
  // Nor a product with boosters in it: the Turtles' "Booster Tin" (A$30 to A$39 on the Play Booster's page), a Deckbuilder's Toolkit, a
  // "Gift Pack", a "Booster Kit" or "Booster Collection" (2026-12-22).
  if (/\btins?\b|\btool\s*kit\b|\bgift\s*packs?\b|\bbooster\s*(?:kit|collection)\b/.test(t)) return null;

  const box = BOX_WORD.test(t) || ((/\bdisplay\b/.test(t) || SPANISH_BOX.test(t)) && PACK_WORD.test(t));
  if (box || (caseWord && PACK_WORD.test(t))) {
    const line = boosterLine(t, set);
    if (line === "vague") return "vague";
    if (caseWord) {
      const c = line === "play" ? "play-booster-box-case" : line === "collector" ? "collector-booster-box-case" : null;
      return c && wrongCaseQuantity(title, c) ? null : c;
    }
    return BOX_OF[line];
  }
  if (caseWord) return null;
  // A single booster: "Play Booster", "Collector Booster Pack", "Draft Booster", "Sleeved Play Booster".
  if (PACK_WORD.test(t)) {
    const line = boosterLine(t, set);
    return line === "vague" ? "vague" : PACK_OF[line];
  }
  return null;
}

/** The product type a title describes, or null when it isn't one we compare (or its booster line can't be read). */
export function classify(title: string): TypeKey | null {
  const c = classifyIn(title, setOf(title));
  return c === "vague" ? null : c;
}

// ── identity ─────────────────────────────────────────────────────────────────

// Words that say nothing about WHICH product a title is. Removed before the remaining words become the identity of a Commander
// deck, a Secret Lair drop, a Scene Box, …
const BUNDLE_SELLER_WORDS = new Set([
  "factory", "fast", "ship", "ships", "shipping", "shipped", "free", "hand", "brand", "new", "nib", "ready", "now", "stock", "instock",
  "mint", "official", "authentic", "genuine", "wotc", "wizards", "coast", "release", "presale", "preorder", "pre", "order", "box", "one",
]);

const NOISE = new Set(
  (
    "magic the gathering mtg tcg trading card cards game games wizards coast of a an and with w for to on by from in english eng en " +
    "sealed new brand official product products pre order preorder preorders presale release released releases date dated stock " +
    "instock limited universes beyond ub au us uk nz ca eu sg version ver item items sale free shipping ship ships only each " +
    "includes including contains featuring feat ft store online available now coming soon " +
    "commander deck decks precon preconstructed booster boosters pack packs box boxes display kit bundle bundles scene " +
    "prerelease pre x edition " +
    "max per customer household person account local pickup pick up livestream live stream msrp vat deal webstore tbd " +
    "jan feb mar apr may jun jul aug sep sept oct nov dec play draft set " +
    // Store notes that split one product into two pages (2026-10-26 audit: "Edge of Eternities Bundle - One per customer",
    // "Secret Lair Bundle - delayed until after …", "Beam Me Up Bundle - releases Nov 6th").
    "delayed delay until after january february march april june july august september october november december " +
    // Release-date notes (2026-10-26 Star Trek cleanup): "(Approx 20th Nov 2026)", "(Delays Expected)"; "Collector's Editions".
    "editions approx approximately expected delays " +
    // Store words in other languages and catalogue words (2026-11-18 audit: "Vorbestellung: MTG - Nauctis … (EN)", "(PREVENTA) …
    // Inglés", "RESERVA - …", "Preordine …", "… Bundle - englisch", "Magic the Gathering CCG …" each made a second page of a product
    // other stores list). They say a title is a pre-order or English, never which product it is.
    "ccg vorbestellung vorbestellungen preventa reserva preordine prenotazione englisch ingles anglais inglese engels " +
    // French "(PRÉCOMMANDE)" (2026-11-21 audit: gametime's four Nauctis and four Darkhold Destiny decks each had a one-store twin).
    "precommande precommandes " +
    // "ab 13.11.2026" (German "from"), "Der Hobbit", "El Hobbit", "Einsteigerbox" (German for the Beginner Box).
    "ab der el einsteigerbox " +
    // 2026-11-22 audit: store misspellings of the game ("Magic The Gatheing", "Gatherigng"), "Universes Beyon",
    // side7's "Starterset", "Avater the Last Airbender", Italian and French "Lo Hobbit" / "Le Hobbit" (English product, ENG).
    "gatheing gatherigng gatherig beyon starterset avater lo le " +
    // 2026-12-22: a Spanish shop's packs and box ("Bundle 9 Sobres"), "Regular Edt."; and the words that had a page each for a product other
    // shops sell: "Factory Sealed", "NEU & OVP", "BNIB", "(Clearance)", "Edizione Limitata", "Copy of MTG - …", "Pre-Orders", "Bundle de …",
    // "(Ang)", eventhorizonhobbies' "Gathring", thecardhubaustralia's "(Inverell)", and the set codes of the Commander decks themselves.
    "sobre sobres caja edt factory neu ovp bnip bnib nib clearance restock estimated estimate collectible edizione limitata copy orders " +
    "prorder de les ang englische englischer karten commanderdeck kits gathring gatheringx inverell scd m3c dsc znc msc lcoi " +
    // The same day, the near-twins read page by page: "Fat Pack mit 9 Play-Boostern", "Pre-order TBA", "Unopened", "Beginnerbox".
    "mit boostern tba unopened beginnerbox edtion"
  ).split(" "),
);
// Words that describe a KIND of product rather than which one it is: a title left with only these names no particular product.
// "Commander Deck (Assorted)", "Commander Decks LIMIT 1 ea.", "Scene Box (Random)": a store picks which deck or box, so the title
// names none. Dropped for the types sold as several named products; a title left with no name is then refused as vague.
const PICKED_WORDS = new Set(["assorted", "random", "ea"]);
const PICKED_TYPES = new Set<TypeKey>(["commander-deck", "scene-box"]);
// "premium" is the Premium Edition marker of a deck, never its name (2026-11-21: "Nauctis … Premium Edition Commander Decks", one
// deck picked by the store at US$80, sat on one page with a C$450 "Premium Edition Commander Deck Bundle" of all four).
const DESCRIPTORS = new Set("foil nonfoil regular collector collectors starter beginner collection gift special premium".split(" "));

// SKU brackets stores append: "[MKM]", "(BLB-PB)", "[DSC - N/A]", "[Q01 - 2022]", "[SLD - 33]". Upper-case codes only, read before the title is
// lowercased. "(FOIL)" is no code: it says which of a Secret Lair drop's two products this is.
const SKU_BRACKET = /\[\s*(?!FOIL\b)[A-Z][A-Z0-9-]{1,7}\s*\]|\(\s*(?!FOIL\b)[A-Z][A-Z0-9]{1,4}(?:-[A-Z0-9]{1,4})?\s*\)|\[\s*[A-Z0-9]{2,5}\s+-\s+(?:N\/A|[A-Z0-9]+)\s*\]/g;
/**
 * A store's note between asterisks ("*NEW*", "*LIMIT 1*") says nothing about which product it is, but the finish does: "Secret Lair Drop:
 * Garfield *FOIL*", "… *RAINBOW FOIL Edition*" (2026-12-22: 13 foil drops stood on their non-foil pages).
 */
const dropStarredNotes = (t: string) => t.replace(/\*+([^*]*)\*+/g, (_, note: string) => (/(?<!\bnon[\s-]*)\bfoil\b/i.test(note) ? ` ${note} ` : " "));
// Unbracketed store notes, removed before tokenising.
const STORE_NOTE =
  /\b(?:limit(?:ed)?\s*(?:to\s*)?)?(?:max(?:imum)?\s*)?(?:\d+|one)?\s*(?:x\s*)?(?:per\s*(?:customer|client|household|person|order|account|event)|por\s*cliente|par\s*client|pro\s*kunde)\b|\blimit(?:ed)?\s*(?:of\s*)?\d+\b|\b(?:local|in[\s-]*store)\s*pick[\s-]*ups?(?:\s*only)?\b|\bpick[\s-]*up\s*only\b|\blive\s*-?\s*stream(?:\s*only)?\b|\b\d{1,2}%\s*vat\b|\b(?:read|see)\s*(?:item\s*)?description\b|\bdate\s*tbd\b|\bmsrp\s*deal\b|\b(?:release|releases|releasing|ships?|shipping|limit(?!\s*break\b)|max|eta|due|arriving)\b[^)\]]*[)\]]/g;

// Release-date notes, never a product's words: German pre-sale "(VVK - 06.11.2026)", "Vorverkauf", "(Approx 20th Nov 2026)",
// "(Available November 6th)", "(Delays Expected)", "Release Date: 13th of November 2026", a bare dd.mm.yyyy.
const DATE_NOTE =
  /[(\[]\s*(?:vvk|vorverkauf|approx(?:imately)?|est(?:imated)?|expected|available|delays?\s*expected|may\s*be\s*delayed)\b[^)\]]*[)\]]|\bvvk\b|\bvorverkauf\b|\b\d{1,2}\.\d{1,2}\.(?:19|20)\d\d\b|\brelease\s*date\s*:?\s*(?:\d{1,2}(?:st|nd|rd|th)?\s*(?:of\s*)?[a-z]+|[a-z]+\s*\d{1,2}(?:st|nd|rd|th)?)\s*,?\s*(?:(?:19|20)\d\d)?/g;

// A store's delay note, before STORE_NOTE takes its "ETA)" and leaves "(delayed no" behind (2026-11-20: "Beam Me Up Bundle
// [PREORDER] (DELAYED NO ETA)", "(Delayed Availability)" each made a one-store page of the Beam Me Up Bundle).
const DELAY_NOTE = /[(\[]\s*delayed\b[^)\]]*[)\]]/g;

/** The markers of a deck that is another product than the plain one: the same 100 cards in foil, sold at two or three times the price. */
function deckEdition(t: string, set: MtgSet | null): string[] {
  // Nauctis's foil decks are "Premium Edition" (Wizards and TCGplayer); a store calling one a "Collector Edition" names the same deck. Marvel
  // Super Heroes' Collector's Editions come in a gold box, and cardchasersmtl writes no more than that: "(Gold)" at C$239.99, "(Black)" at 84.99.
  const foil = /\bcollector'?s?\b(?!\s*booster)|\bce\s*commander\b/.test(t) || (set?.code === "msh" && /\(\s*gold\s*\)/.test(t));
  if (set?.code === "nau") return foil || /\bpremium\b/.test(t) ? ["premium"] : [];
  return foil ? ["collector"] : [];
}

function signatureTokens(title: string, set: MtgSet | null, type: TypeKey): string[] {
  const whole = normalizeTitle(title).toLowerCase();
  // One of the set's listed Commander decks, Scene Boxes, named bundles or Prerelease Packs, whatever else the title says.
  const listed = lineSignature(whole, type, set?.code);
  if (listed === "several") return [];
  if (listed) return [...new Set([...listed, ...(type === "commander-deck" ? deckEdition(whole, set) : [])])].sort();
  let t = dropStarredNotes(normalizeTitle(title).replace(SKU_BRACKET, " ")).toLowerCase().replace(DELAY_NOTE, " ").replace(STORE_NOTE, " ").replace(DATE_NOTE, " ");
  // Avatar's Commander's Bundle is one product whatever else a shop writes: some call it the set's Gift Bundle (Wizards made none), one
  // uses the set's Spanish name ("Avatar La Leyenda de Aang: Commander Bundle").
  if ((type === "bundle" || type === "special-bundle") && set?.code === "tla" && (COMMANDER_BUNDLE.test(t) || /\bgift\b/.test(t))) return ["commander"];
  // A store's own SKU written into the title ("Starter Collection MTG-FND-STC", "Bundle MTG-StarTrek-BNDL"): a catalogue code, not
  // the product's name (2026-11-18). Removed before the set's name, which would otherwise eat "StarTrek" out of the middle of it.
  t = t.replace(/\bmtg-[a-z0-9]+(?:-[a-z0-9]+)+\b/g, " ");
  // Store notes that say nothing about which product (2026-11-20 audit): "(New Arrival)" on any product, "1pc" (one of it). Nor does a
  // barcode ("UPC195166134236"), or the languages a print is sold in ("ITA\\ENG"; 2026-12-22).
  t = t.replace(/\bnew\s*arrivals?\b|\b1\s*pcs?\b|\bupc\s*:?\s*\d{6,}\b/g, " ");
  t = t.replace(/\b(?:ita?|de|fr|es)\s*[\\/|&+]\s*eng?\b|\beng?\s*[\\/|&+]\s*(?:ita?|de|fr|es)\b/g, " ");
  // 2026-11-22 audit of one-store twins: a "[Special Deals]" shelf label; store spellings of one name ("Treasures of Smuag",
  // "Treasure of Smaug", "Smaug™", "Crack the Plate", "Multi Verse Reforged", "Multiverses Reforged", "Tales from Middle Earth").
  t = t
    .replace(/[(\[]\s*special\s*deals?\s*[)\]]/g, " ")
    .replace(/\buniverse\s*beyond\b/g, "universes beyond")
    .replace(/\bsmuag\b/g, "smaug")
    .replace(/\bsmaugtm\b/g, "smaug")
    .replace(/\btreasure'?s?\s*of\s*smaug\b/g, "treasures of smaug")
    .replace(/\bcrack\s*the\s*plate\b/g, "crack the plates")
    .replace(/\bmulti\s*-?\s*verses?\s*reforged\b/g, "multiverse reforged")
    .replace(/\btales\s*from\s*middle\b/g, "tales of middle");
  if (PICKED_TYPES.has(type)) {
    // "Pick one" listings of a Commander deck or Scene Box (2026-11-20 audit, each its own one-store page): "(Choose Your Style)",
    // "(4 options)", "[Various]", "(Various Styles)", "(See Variants)", "(au choix)", "Pick Your Scene", "Choose one", "Individual
    // Commander Decks", "(Assorted see instore for availability)", "Standard Edition". The store picks the deck, so the title names
    // none; with these gone a title naming no deck is refused as vague, and one that does name its deck keys onto that deck.
    t = t.replace(
      /\b(?:choose|pick)\s*(?:your\s*)?(?:style|scene|deck|variant|one)s?\b|\bvarious(?:\s*styles?)?\b|\bsee\s*variants?\b|\b\d+\s*options?\b|\bau\s*choix\b|\bindividual\b|\bsee\s*in\s*-?\s*store\s*for\s*availability\b|\bstandard\s*edition\b|\b\d*\s*varieties\b/g,
      " ",
    );
  }
  if (type === "scene-box") {
    // 2026-11-23 audit of one-store twins: what a Scene Box holds is not which one it is (side7's "Star Trek Scene Box: Enterprise-Q
    // (incl. 3 play boosters)"); store spellings of Marvel Super Heroes' villains box ("Villians Unleashed", 8 stores, and "Villains
    // United", 2 stores, on the set's only villains box beside Heroes United).
    t = t
      .replace(/[(\[]\s*incl(?:\.|uding|udes)?\s*\d+\s*(?:play\s*|collector\s*)?boosters?\s*[)\]]/g, " ")
      .replace(/\bvillians\b/g, "villains");
    if (set?.code === "msh") t = t.replace(/\bvillains\s*united\b/g, "villains unleashed");
  }
  if (type === "prerelease-pack") {
    // 2026-11-23 audit: a Prerelease Pack sold outside the event is the same box. "Take Home Prerelease Kit", "Prerelease Pack Take
    // Home", "At-Home Prerelease Kit", "Prerelease at Home Pack Kit (No Additional Packs)" and cardknights' German "6 Play-Booster &
    // exklusive Foil-Promokarte" (the pack's own contents) each made a one-store page beside the set's Prerelease Pack. A kit with
    // EXTRA boosters added is a store's bundle and is refused in identify().
    // 2026-12-22: "(Stay at Home)", "Prerelease @ Home", "from home Kit", "At-Home Tournament Kit", "(NO PRIZE PACKS)", "(Individual Kit)", "6 Packs,
    // Promo Card", "- Web", a branch's town, and one picked by the shop where the set has only one.
    t = t
      .replace(/\b(?:stay\s*)?(?:take|at|from)\s*-?\s*home\b|\bhome\b|\btournament\b|\bno\s*(?:additional|prize)\s*(?:packs?|boosters?)\b/g, " ")
      .replace(/\bexklusive?\s*foil\s*-?\s*(?:promo\s*-?\s*)?karten?\b|\bpromo\s*cards?\b|\bindividual\b|\bturtle\b|\bweb\b|\bnorfolk\b/g, " ")
      .replace(/\b(?:assorted|random(?:ized|ly)?|various|multiple|\d+)\s*(?:clans?|types?|options?|styles?|variants?(?:\s*available)?|select(?:ed)?)\b|\b(?:assorted|random(?:ized)?)\b/g, " ");
  }
  if (type === "commander-deck") {
    // 2026-11-19 audit of one-store twins: a Commander deck's colour identity ("(Federation Fleet Blue-Red-White)"), a store note
    // ("(New Arrival)", "(Single Pack)") and store misspellings ("Kilngon", "We Are The Borgs", "Terror Of The Abyss", "The Ruinous
    // Power") made a second page of a deck other stores list. Colours only as a hyphenated run of two or more, never one word.
    t = t
      .replace(/\b(?:white|blue|black|red|green)(?:\s*[-/]\s*(?:white|blue|black|red|green)){1,4}\b/g, " ")
      .replace(/[(\[]\s*single\s*pack\s*[)\]]/g, " ")
      // 2026-11-29: "Foundations Starter Commander Deck" is the Foundations Commander Deck; "Keep Engineering" is elemental's typo.
      .replace(/\bkilngon\b/g, "klingon")
      .replace(/\bthe\s*borgs\b/g, "the borg")
      .replace(/\bterror\s*of\s*the\s*abyss?\b/g, "terrors of the abyss")
      .replace(/\bthe\s*ruinous\s*power\b(?!s)/g, "the ruinous powers");
    // 2026-11-29: "Foundations Starter Commander Deck" (either word order) is the Foundations Commander Deck, and "Keep Engineering"
    // is elemental's typo. Only titles that name Foundations; the classifier above leaves other sets' Starter decks as Decks.
    if (/\bfoundations\b/.test(t) && /\bstarter\s*commander\b/.test(t)) t = t.replace(/\bstarter\s*commander\b/g, "commander").replace(/\bkeep\s*engineering\b/g, "keen engineering");
    // Nauctis's foil decks are "Premium Edition" (Wizards and TCGplayer); a store calling one a "Collector Edition" names the same
    // deck. Only for Nauctis: the sets before it call theirs Collector's Editions, keyed under the "collector" marker below.
    if (set?.code === "nau") t = t.replace(/\bcollector'?s?\s*edition\b|\bcollectors?\s*edt?\b/g, " premium ");
  }
  const markers: string[] = [];
  // A Collector's Edition Commander deck (the same 100 cards in foil) is a different product from the deck.
  if (type === "commander-deck" && /\bcollector'?s?\s*edition\b|\bcollectors?\s*edt?\b/.test(t)) markers.push("collector");
  if (type === "secret-lair") {
    // Foil and non-foil editions of a drop are different products. A title naming only the drop is its non-foil edition: TCGplayer
    // and the stores list every drop's plain edition as "Non-Foil Edition", and a foil one always says "Foil" (2026-12-11: "The
    // Balance of Power" and "Balance of Power (Non-Foil)" were two pages of one product, split by this rule).
    // eBay cuts a title at 80 characters: "… Tome of the Astral Sorceress - Rainbow Foi", "… Furbys The Gathering - Rainbow F".
    t = t.replace(/\brainbow\s+fo?i?\b/g, "rainbow foil");
    markers.push(isFoilDrop(t) ? "foil" : "nonfoil");
    t = t.replace(/\bnon?\s*-?\s*foi(?:l(?:s|ed)?)?\b|\bfoil(?:s|ed)?\b|\b(?:regular|rainbow|traditional|galaxy|etched|textured|halo|surge)\b/g, " ");
    t = dropText(t).replace(/\bsecret\s*lair\b|\bdrop\s*series\b|\bsuperdrop\b|\bdrops?\b/g, " ");
  }
  if (type === "collection") {
    // "FTV" is From the Vault, "Boxed Set", "Premium Ed." and a catalogue number ("WOCC25850000") say nothing.
    t = t.replace(/\bftv\b|\bboxed\b|\bed\b|\bwocc\d+\b/g, " ");
  }
  if (type === "deck") {
    // The cards inside (ateliertcg's "Duel Decks: Mind Vs. Might (60X2/6/6)") and the year of a Duel Decks pair, which its two names already
    // tell. An Archenemy deck is a "Theme Deck" at TCGplayer alone (2026-12-22).
    t = t.replace(/\b60\s*x\s*\d(?:\s*\/\s*\d+)*\b/g, " ");
    if (/\bduel\s*decks?\b/.test(t) && /\bvs\b/.test(t)) t = t.replace(/\b20[012]\d\b/g, " ");
    if (/\barchenemy\b/.test(t)) t = t.replace(/\btheme\b/g, " ");
  }
  if (type === "starter") {
    // A Beginner Box, a Starter Collection and a Starter Kit of one set are three products.
    if (/\bbeginner'?s?\s*box\b/.test(t)) markers.push("beginner");
    else if (/\bstarter\s*collection\b/.test(t)) markers.push("collection");
    else if (/\bwelcome\b/.test(t)) markers.push("welcome");
    else markers.push("kit");
    t = t.replace(/\bbeginner'?s?\b|\bstarter\b|\bcollection\b|\bwelcome\b/g, " ");
    // How a store describes the kit, never which one (2026-11-22): "Learn to Play", "2 Ready-to-Play Decks", "2 Player Starter Kit".
    // "Single Pack" is one box, not another product (sagaconcepts' "… Beginner Box Single Pack").
    t = t.replace(/\blearn\s*to\s*play\b|\bready\s*-?\s*to\s*-?\s*play\b|\b\d?\s*-?\s*players?\b|\bsingle(?:\s*pack)?\b/g, " ");
    // What is in the box: "Starter Collection (387 kaarten)" (lichcards, 2026-12-31).
    t = t.replace(/\b\d+\s*(?:kaarten|karten|cards?)\b/g, " ");
    // The yearly kit has one name on the box and another in the shops, for the MTG Arena codes inside: "Starter Kit 2023", "2023 Arena Starter
    // Kit" (TCGplayer). There is one a year (2026-12-22).
    if (!set) t = t.replace(/\barena\b/g, " ");
  }
  if (set) {
    const own = matchers().find((x) => x.set.code === set.code);
    if (own) t = t.replace(new RegExp(own.re.source, "gi"), " ");
    // The set's own code ("Star Trek TRK Commander Deck") names the set, not the product.
    t = t.replace(new RegExp(`\\b${escapeRe(set.code)}\\b`, "g"), " ");
    // "Commander Legends 2: Battle for Baldur's Gate", "CL Baldur's Gate": the first half of the set's name (2026-12-22).
    if (set.code === "clb") t = t.replace(/\bcommander\s*legends(?:\s*2)?\b|\bcl\b/g, " ");
    // "Marvel Super Heroes - Heroes Beginner Box" (cardsandcoasters) is the set's Beginner Box.
    if (set.code === "msh" && type === "starter") t = t.replace(/\bheroes\b/g, " ");
  }
  if (type === "bundle" || type === "special-bundle") {
    // "Beam Me Up Fat Pack Bundle", "'Beam Me Up' Special Bundle": the Fat Pack is the Bundle's old name, "special" is our type. "Standard Bundle"
    // is the plain one, and so is one that goes on to say what is inside: "Bundle [8 Set Boosters+Accessories]", "Bundle (EN) | 9 Play-Booster,
    // Foil-Länder & exklusive Bonusinhalte", "Bundle - 9 Boosters, Lands & Accessories" (2026-12-22).
    // "Cowa-Bundle" is a joke on the Turtles' own Bundle.
    t = t.replace(/\bfat\s*packs?\b|\bspecial\b|\bstandard\b|\bcowa\b/g, " ").replace(/\b\d+\s*(?:play|set|draft)?\s*-?\s*boosters?(?:\s*packs?)?\s*[,+&].*$/, " ");
  }
  // Store spellings of one name (2026-10-26): "Divergent Timelines" is the Divergent Timeline Scene Box, "We Are The Bog" the Borg deck.
  t = t.replace(/\bdivergent\s*timelines\b/g, "divergent timeline").replace(/\bwe\s*are\s*the\s*bog\b/g, "we are the borg");
  // 2026-11-18: "Terrors of the Abys" (Miniature Market) is the Terrors of the Abyss deck.
  t = t.replace(/\bof\s*the\s*abys\b/g, "of the abyss");
  t = t
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/g, " ") // a date's day ("Nov 6th"), never a product's
    // Purchase limits as whole phrases ("Limit One", "One per customer"): "Limit Break VII" is a Final Fantasy deck's own name.
    .replace(/\blimit(?:ed)?\s*(?:to\s*)?(?:one|\d+)\b(?:\s*per\s*\w+)?|\b(?:one|\d+)\s*per\s*(?:customer|household|order|person|account)\b/g, " ")
    .replace(/\bcollector'?s?\s*edition\b|\bcollectors?\s*edt?\b/g, " ")
    // "Commander 2019", "Commander: Bloomburrow" leftovers, trailing ISO dates.
    .replace(/\bcommander\b/g, " ")
    .replace(/\b(?:19|20)\d\d\s*-\s*\d\d\s*-\s*\d\d\b/g, " ")
    // Possessives: "Marvel's" and "Marvels" tokenise alike.
    .replace(/'s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ");
  // A set's own Starter Kit or Starter Collection is one product: its year ("Bloomburrow Starter Kit 2024", "2024 Foundations Starter
  // Collection") repeats the set's. Only a set-less kit ("Starter Kit 2023") is told apart by its year.
  const yearly = type === "deck" || type === "secret-lair" || (type === "starter" && !set);
  const words = new Set<string>();
  for (const w of t.split(" ")) {
    if (!w || NOISE.has(w)) continue;
    if (PICKED_TYPES.has(type) && PICKED_WORDS.has(w)) continue;
    // Counts are not identity; years are only for the lines that repeat every year (Challenger decks, Secret Lair drops).
    // A Secret Lair drop keeps every number: "Vol. 1" and "Vol. 2", "City Styles 2", "Beyond Vault 33" are different drops.
    if (/^\d+$/.test(w) && type !== "secret-lair" && !(yearly && /^(?:19|20)\d\d$/.test(w))) continue;
    if (w.length < 2 && !/^[ivx]$/.test(w) && !(type === "secret-lair" && /^\d$/.test(w))) continue;
    words.add(w);
  }
  if (type === "secret-lair") {
    // A drop shops name in several ways, by its list; a title with no drop left in it names none, whatever its finish.
    const drop = dropSignature(whole, [...words]);
    if (drop) return drop.length ? [...new Set([...drop, ...markers])].sort() : [];
  }
  return [...new Set([...words, ...markers])].sort();
}

export interface SealedIdentity {
  groupKey: string;
  type: TypeKey;
  typeLabel: string;
  set: MtgSet | null;
  name: string; // display name for a NEW product row
  slugBase: string; // preferred slug for a NEW product row
}

export type Rejection =
  | "foreign"
  | "not-sealed"
  | "accessory"
  | "multiple"
  | "retail-edition"
  | "not-magic"
  | "unclassified"
  | "no-set"
  | "vague"
  | "cancelled";

/**
 * Products their maker cancelled for good, by key: a store that still lists one cannot ship it, so no title is one, and the exporter
 * (lib/focus.ts) sends the page it had to its type's. Only on the maker's own word, never a store's; none is ever guessed.
 * - Star Trek Beginner Box: "This product has been canceled in all regions" (Wizards of the Coast, 21 September 2026,
 *   magic.wizards.com/en/news/announcements/statement-on-the-cancellation-of-the-star-trek-beginner-box).
 */
export const CANCELLED: ReadonlySet<string> = new Set(["starter|trk|beginner"]);

/** Never produced since the Magic port; kept so code that names the Pokémon-era rejection keeps compiling. */
export type LegacyRejection = "not-pokemon";

export function slugify(s: string): string {
  return normalizeTitle(s)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/g, "");
}

/**
 * A title without its filler: trailing " | …" segments that name no product ("| Magic: The Gathering", "| Good Games").
 * Leading segments stay, and so does any segment with a product word or a set name in it. So do all of a Secret Lair title's: they are the
 * drop's name or its finish as often as not ("Avatar: The Last Airbender | One With The Elements", "Final Fantasy: Game Over | FOIL"; 2026-12-22).
 */
function stripFiller(t: string): string {
  let segs = t.split(/\s\|\s/);
  if (segs.length > 1 && classifyIn(t, null) !== "secret-lair") {
    let last = segs.length - 1;
    while (last > 0 && classifyIn(segs[last], detectSet(segs[last])) === null && !detectSet(segs[last])) last--;
    segs = segs.slice(0, last + 1);
  }
  return segs.join(" ");
}

// Store notes that appear unbracketed in names.
const NAME_NOTE = new RegExp(
  [
    "\\b(?:max(?:imum)?\\s*)?\\d*\\s*(?:x\\s*)?per\\s*(?:customer|household|person|order|account)\\b",
    "\\blimit\\s*(?:of\\s*)?\\d+\\b",
    "\\bpre[\\s-]?orders?\\b",
    "\\bpresale\\b",
    "\\bwebstore\\b",
    "\\bdate\\s*tbd\\b",
    "\\btbd\\b",
    "\\b(?:local|in[\\s-]*store)\\s*pick[\\s-]*ups?(?:\\s*only)?\\b",
    "\\bpick[\\s-]*up\\s*only\\b",
    "\\blive\\s*-?\\s*stream(?:\\s*only)?\\b",
    "\\bin[\\s-]*store\\s*only\\b",
    "\\b\\d{1,2}%\\s*vat\\b",
    "\\bbrand\\s*new\\b",
    "\\b(?:official\\s*)?factory\\s*sealed\\b",
    "\\bsealed\\b",
    "\\benglish\\s*ver(?:sion)?\\b",
    "\\b(?:19|20)\\d\\d-\\d\\d-\\d\\d\\b",
  ].join("|"),
  "gi",
);
const NAME_BRACKET_NOISE = /\s*[([]\s*(?:english|englisch|anglais|preordine|vorbestellung|eng|en|sealed|new|live|presale|pre[\s-]?orders?|in\s*stock|mtg|magic|(?:19|20)\d\d-\d\d-\d\d)\s*[)\]]\s*/gi;
// A trailing segment that is the store's category, not the product: "- Magic: The Gathering", "| MTG", "- English".
const NAME_TAIL = /\s*[-–—|:]\s*(?:magic(?:\s*:?\s*the\s*gathering)?|mtg|tcg|english|new|sealed|pre-?order|tbd)\s*$/i;
// The language a shop ends on, with or without a dash: "… Intro Pack Azorius Advance Englisch", "… Fire Surge - EN", "Starter Kit – Englisch –
// Neu & OVP" (2026-12-31). "EN" only in capitals and only at the very end.
const NAME_LANG_TAIL = /\s*(?:[-–—|:]\s*)?(?:\b[Ee]nglisch|\b[Aa]nglais|\bE(?:N|NG)|\b(?:NEU|Neu)\s*(?:&|und)\s*OVP)\s*$/;

const ACRONYMS = new Set(["MTG", "TCG", "UB", "II", "III", "IV", "VI", "VII", "VIII", "IX", "XI", "XII", "XIII", "XIV", "XV", "XVI", "MH3", "MH2", "SLD", "VIP", "TMNT"]);
const SMALL_WORDS = new Set(["of", "and", "the", "a", "an", "in", "on", "with", "&", "vs", "x"]);

/** An ALL-CAPS name in title case ("BLOOMBURROW BUNDLE" → "Bloomburrow Bundle"), keeping the game's acronyms. */
export function titleCase(t: string): string {
  return t.replace(/[\p{L}\p{N}'’]+/gu, (w, i: number) => {
    const up = w.toUpperCase();
    if (ACRONYMS.has(up)) return up;
    const low = w.toLowerCase();
    if (i > 0 && SMALL_WORDS.has(low) && !/[-–—:(\[|]\s*$/.test(t.slice(0, i))) return low;
    return low.replace(/^\p{L}/u, (c) => c.toUpperCase());
  });
}

/** Is a name shouted? Two or more words of three letters in capitals, and most such words are. ("FINAL FANTASY" alone is a name.) */
function isAllCaps(t: string): boolean {
  const words = (t.match(/\p{L}{3,}/gu) ?? []).filter((w) => !ACRONYMS.has(w.toUpperCase()) && !/^(?:final|fantasy)$/i.test(w));
  const caps = words.filter((w) => w === w.toUpperCase());
  return caps.length >= 2 && caps.length >= words.length * 0.6;
}

/** The store's title, tidied into a product name (for Commander decks, Secret Lair drops, …). Idempotent. */
export function cleanName(title: string): string {
  let t = decodeEntities(title)
    .replace(/[\u2063\u200b\u200c\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  t = t
    .replace(SKU_BRACKET, " ")
    .replace(NAME_BRACKET_NOISE, " ")
    .replace(/\s*[([][^)\]]*(?:\bpre[-\s]?orders?|\breleas|\bships?\b|\beta\b|\blimit|\barriv|\bper\s*(?:customer|household|order|person)\b|\bpick[\s-]*up|\bmsrp|\bmax\s*\d)[^)\]]*[)\]]\s*/gi, " ");
  t = dropStarredNotes(t)
    .replace(NAME_NOTE, " ")
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // "Magic: The Gathering -", "MTG:", "Magic " lead-ins go ("Magic Secret Lair - …", "Magic The Hobbit - Bundle").
  t = t
    .replace(/^\s*(?:magic\s*:?\s*the\s*gathering|magic\s*the\s*gatherig|mtg|magic)\s*(?:tcg|trading\s*card\s*game)?\s*[:\-–—|]?\s*/i, "")
    .replace(/^\s*universes\s*beyond\s*:\s*/i, "")
    .replace(/\s+/g, " ");
  const segs = t.split(/\s\|\s/);
  if (segs.length > 1 && classify(t) !== "secret-lair") {
    let last = segs.length - 1;
    while (last > 0 && classify(segs[last]) === null) last--;
    t = segs.slice(0, last + 1).join(" | ");
  }
  t = t.replace(NAME_TAIL, "").replace(NAME_TAIL, "").replace(NAME_LANG_TAIL, "").replace(NAME_LANG_TAIL, "");
  t = t
    .replace(/(?:\s*[-–—|:]\s*){2,}/g, " - ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:\-–—|,]+|[\s:\-–—|,]+$/g, "")
    .trim();
  if (isAllCaps(t)) t = titleCase(t);
  return t.length >= 4 ? t : decodeEntities(title).trim();
}

const PRERELEASE_EVENT =
  /(?<!\bper\s)\bevents?\b|\b\d{1,2}(?::\d\d)?\s*(?:am|pm)\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b\d{1,2}\s*h\s*\d\d\b|\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|lunes|martes|miercoles|jueves|viernes|sabado|domingo|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica)\b/i;

// "Jumpstart" is the 2020 set's whole name and also what every later set calls its Jumpstart boosters, so a title whose set we do not
// know lands on it: "Core Set 2022 - Jumpstart Booster Pack", "Tous Phyrexians - Booster Jumpstart", "Jumpstart 2021", "[JMP - 2022]"
// (2026-12-22: Avatar's US$104.95 box was the 2020 box's cheapest price beside US$240 and more). Any word that is neither noise nor the
// set's own, or any other year, and the title is refused.
const JMP_WORDS = new Set(["open"]);
function otherJumpstart(title: string, t: string, set: MtgSet, type: TypeKey): boolean {
  return /\b20(?!20\b)\d{2,3}\b/.test(normalizeTitle(title)) || signatureTokens(t, set, type).some((w) => !JMP_WORDS.has(w));
}

/** Multi-kind types that may stand without a set: their own names say which product (a Secret Lair drop, a Duel Deck). */
const SETLESS_OK = new Set<TypeKey>(["secret-lair", "deck", "collection", "starter"]);

/**
 * Identify a store title as a comparable Magic sealed product.
 *
 * `strict` is for titles read from a collection that isn't Magic-specific ("pre-orders", "booster-boxes"): those must say Magic
 * ("MTG", "Magic: The Gathering") or use a product word only Magic has ("Play Booster", "Commander Deck", "Secret Lair"), since a
 * set name alone ("Final Fantasy", "Star Trek", "The Hobbit") could be another game's or another product's.
 *
 * `options` are what the listing's own options are called: a title with the set's or the deck's name in the shop's language is still the
 * English product when an option says so ("Avatar La Leyenda de Aang: Black Sun Scene Box", Idioma: Inglés).
 */
// A store's category label in front of the name, never part of it: "CCG: Aetherdrift Bundle" (gongaii, bonafidecomicstore, bamcards,
// magessanctum…). Left in, "ccg" became one of the product's signature words and 117 one-store twins of real products existed
// (2026-11-03), each missing from the real product's comparison.
const STORE_PREFIX = /^\s*ccg\s*[:\-–—|]\s*/i;

// A "[Prerelease]" tag on a Commander deck or a Collector Booster is the store's pre-order shelf, not the Prerelease Pack (2026-11-22:
// alohacardshop's "Klingon Fury - … Star Trek Commander Deck [Prerelease]", "Star Trek - Collector Booster Pack [Prerelease]", each a
// one-store page beside the deck's and the pack's own). Only a bracketed tag or a leading "Prerelease -", and only when the rest
// names the deck or the pack and no other prerelease.
const PRERELEASE_TAG = /[[(]\s*pre\s*-?\s*release\s*[\])]|^\s*pre\s*-?\s*release\s*[-:–—|]\s*/i;

// The Foundations Starter Collection comes in a box styled as a spellbook, and stores name it so (2026-12-04 audit): "Foundations
// Starter Collection Spellbook" (7 US stores, US$46-70, "(3 Packs)") and "Foundations Starter Spellbook" (3 stores) each had a page
// of their own beside the Starter Collection's (81 US offers, US$38-60), and the second was read as a Collection. Foundations only:
// Signature Spellbooks and other sets' Spellbooks are different products.
const FDN_SPELLBOOK = /\bstarter\s*(?:collection\s*)?[-:–—|]?\s*spellbook(?:\s*box)?\b|\bspellbook\s*[-:–—|]?\s*starter\s*collection\b/i;
// Misspellings that hide which product a title is (2026-12-22).
const MISSPELT: [RegExp, string][] = [
  [/\bprelease\b/gi, "Prerelease"], // "The Hobbit: Prelease Pack" (hobbyhub)
  [/\bcollecctor\b/gi, "Collector"], // "Collecctor Booster TMNT" (metamorfo)
  [/\bdislay\b/gi, "Display"], // "Collector Booster Dislay" (racoonrises)
  [/\baftrmath\b/gi, "Aftermath"], // "March of the Machine The Aftrmath- Collectors Booster Box" (eventhorizonhobbies), read as the big set's
  [/\bnauctis\b([\s:,–—-]*(?:the\s*)?)sunken\s*city\b/gi, "Nauctis$1Sunken Realm"], // "Nauctis: The Sunken City - Booster Bundle" (redriotgames)
  [/\buniversed\s*beyond\b/gi, "Universes Beyond"], // "Universed Beyond - Final Fantasy Starter Kit"
  [/(\bbeginner'?s?\s*box)\s*\(\s*\d+\s*jumpstart[\s-]*(?:decks?|packs?)\s*\)/gi, "$1"], // "Foundations Beginner Box (10 Jumpstart-decks)" (lichcards), read as Foundations Jumpstart
  [/\bBox(?=Magic\b)/g, "Box "], // "Play Booster BoxMagic The Gathering:" (gameskingstore)
];

// "Fondamenti" is Foundations' Italian name. An Italian store's English print says so: "Magic Foundations: Fondamenti - Beginner Box
// Kit (ENG)" (cardverse, baruzcard) made one-store twins of the Beginner Box and the Starter Collection. Without an English marker,
// or with an Italian one beside it ("ENG/ITA"), it is an Italian (or bilingual) print and refused as foreign, like "(DE/EN)".
const FONDAMENTI_ENG = /\bfoundations\s*[:\\/|–—-]?\s*fondamenti\b/i;

export function identify(
  title: string,
  opts: { strict?: boolean; market?: string; options?: readonly (string | null | undefined)[] } = {},
): SealedIdentity | Rejection {
  title = title.replace(STORE_PREFIX, "");
  for (const [wrong, right] of MISSPELT) title = title.replace(wrong, right);
  // Foundations Jumpstart (j25) is another set: never its "Starter Collection".
  if (/\bfoundations\b(?!\s*jumpstart)/i.test(title) && FDN_SPELLBOOK.test(title)) title = title.replace(FDN_SPELLBOOK, "Starter Collection");
  if (FONDAMENTI_ENG.test(title) && /\b(?:eng|english)\b/i.test(title) && !/\b(?:it|ita|italian|italiano)\b/i.test(title)) {
    title = title.replace(FONDAMENTI_ENG, "Foundations");
  }
  if (/\bfondamenti\b/i.test(title)) return "foreign";
  if (PRERELEASE_TAG.test(title)) {
    const rest = title.replace(PRERELEASE_TAG, " ");
    if (/\bcommander\s*decks?\b|\bcollector'?s?\s*booster\b/i.test(rest) && !/\bpre\s*-?\s*release\b/i.test(rest)) title = rest;
  }
  const t = stripFiller(normalizeTitle(title));
  if (!t) return "unclassified";
  if (FOREIGN.test(withoutFraCode(t, opts.market)) || new RegExp(LANG_NAMES, "i").test(normalizeTitle(title))) return "foreign";
  if (LAST_CODE.test(normalizeTitle(title)) || ((codeBehind(t) || FRENCH_PLAY_BOOSTERS.test(t)) && !SAYS_ENGLISH.test(title))) return "foreign";
  if (LOCAL_NAME.test(t) && !SAYS_ENGLISH.test(title) && !opts.options?.some(isEnglishOption)) return "foreign";
  if (OTHER_GAME.test(t)) return "not-magic";
  if (OTHER_GAME_UB.test(t) && !MAGIC_WORD.test(t) && !MAGIC_PRODUCT.test(t)) return "not-magic";
  if (NOT_SEALED.test(t) || CARD_NUMBER.test(t)) return "not-sealed";
  // A prerelease EVENT (an entry, sold with a day and a time or a venue) is not the Prerelease Pack: "Pre Release - Friday November
  // 6th 6:30pm", "Prerelease | Edinburgh | Sunday 8 November 2026, 12:30pm", "Prerelease events". Read on the whole title, since the
  // venue and time can sit in " | " segments stripFiller drops.
  if (/\bpre\s*-?\s*release\b/i.test(t) && PRERELEASE_EVENT.test(normalizeTitle(title))) return "not-sealed";
  // A store's lot of singles sold as a "bundle": "Star Trek - Rare Bundle", "Uncommon Bundle", "Mythic Bundle".
  if (/\b(?:common|uncommon|rare|mythic)s?\s*bundle\b/i.test(t)) return "not-sealed";
  if (ACCESSORY.test(t)) return "accessory";
  // A playmat named in a " | " segment stripFiller drops is still a playmat: "Edge of Eternities Commander Deck: World Shaper |
  // Playmat for Magic: The Gathering" (videogametrader, US$26.99 against a US$51 deck, 20 Nov 2026).
  if (/\bplay\s*-?\s*mats?\b/i.test(normalizeTitle(title))) return "accessory";
  if (SINGLE_TREATMENT.test(t) && !TREATMENT_OK.test(t)) return "not-sealed";
  if (opts.strict && !MAGIC_WORD.test(t) && !MAGIC_PRODUCT.test(t)) return "not-magic";

  let set = setOf(t);
  const c = classifyIn(t, set);
  if (c === "vague") return "vague";
  if (!c) return "unclassified";
  // The set's Commander decks together are one product; any other multiple is a store's lot. Judged without the set's name, whose
  // digits are not a count ("Masters 25 Booster Pack", "Modern Horizons 3 Play Booster").
  const own = set ? matchers().find((x) => x.set.code === set!.code) : undefined;
  // A booster box's own pack count in brackets ("Play Booster Box (30x Packs)", tcgdragon) says what is inside, not a lot.
  const boxCount = /-booster-box$/.test(c) ? /\(\s*\d{1,2}\s*x?\s*(?:booster\s*)?packs\s*\)/gi : null;
  const bare = (own ? t.replace(new RegExp(own.re.source, "gi"), " ") : t).replace(boxCount ?? /$^/, " ");
  if (c !== "commander-deck-set" && (MULTIPLE.test(bare) || countedPacks(bare))) return "multiple";
  if (soldSingly(c) && PACK_LOT.test(bare)) return "multiple";
  if (c === "commander-deck-set" && /\b(?:[2-9]|[1-9]\d)\s*x\b|\blots?\s*of\b|\bcombo\b/i.test(bare)) return "multiple";

  if (c === "deck" && DECK_LOT.test(bare)) return "multiple";

  let type: TypeKey = c;
  if (type === "secret-lair") set = null;
  // A store's own combination sold as a "bundle" is not a product: "BUNDLE: Reality Fracture Collector Pack, Marvel Play Booster,
  // Reality Fracture Play Booster" (a "BUNDLE:" prefix, or a list naming two or more boosters, packs or decks).
  if ((type === "bundle" || type === "special-bundle") && (/^\s*bundle\s*[:\-–]/i.test(t) || (t.match(/\b(?:boosters?|packs?|decks?)\b/gi)?.length ?? 0) >= 2 && /,/.test(t))) return "multiple";
  if ((type === "bundle" || type === "gift-bundle") && STORE_BUNDLE.test(t)) return "multiple";
  if ((type === "bundle" || type === "gift-bundle") && GERMAN_BUNDLE.test(title) && !SAYS_ENGLISH.test(title) && !opts.options?.some(isEnglishOption)) return "foreign";
  // A bundle with a name of its own is not the set's Bundle: "Secrets of Strixhaven - Codex Bundle", "Duskmourn Nightmare Bundle",
  // "Star Trek - Beam Me Up Bundle". Whatever words are left once the set and the noise are gone name it.
  if (type === "bundle" && set) {
    // Two of the set's named bundles in one title ("Pizza Bundle / Turtle Team-Up Bundle") are neither, and not the plain one either.
    if (lineSignature(t.toLowerCase(), type, set.code) === "several") return "vague";
    // Seller words never name a bundle ("Aetherdrift Bundle - Factory Sealed - Fast Ship", "IN HAND … Bundle").
    const rest = signatureTokens(t.replace(/\bfat\s*packs?\b/gi, " "), set, "bundle").filter((w) => w !== "fat" && !BUNDLE_SELLER_WORDS.has(w) && w !== set!.code);
    if (rest.length) type = "special-bundle";
  }
  // A Prerelease kit with boosters added by the store is the store's bundle, not the Prerelease Pack (2026-11-23: dungeoncomicsandcards'
  // "Star Trek - Take-Home Prerelease Kit (Includes TWO Additional Star Trek Play Boosters)").
  if (type === "prerelease-pack" && /\b(?:includes?|including|with|plus)\s*(?:\d+|two|three|four|five|six)\s*(?:additional|extra|bonus)\b/i.test(t)) return "multiple";
  // A Prerelease Pack holds six boosters: "Reality Fracture Prerelease Pack (15 Packs)" at 480 euros is a display of them (2026-12-22).
  if (type === "prerelease-pack" && (/\b[1-9]\d\s*(?:x\s*)?packs\b/i.test(bare) || PRERELEASE_LOT.test(bare))) return "multiple";
  const info = TYPE_BY_KEY.get(type)!;

  if (info.kind === "set") {
    if (!set) return "no-set";
    if (set.code === "jmp" && otherJumpstart(title, t, set, type)) return "vague";
    if (RETAIL_EDITION.test(t)) return "retail-edition";
    return setProduct(set, type);
  }

  if (!set && !SETLESS_OK.has(type)) return "no-set";
  const tokens = signatureTokens(t, set, type);
  const named = tokens.some((w) => !DESCRIPTORS.has(w));
  // A Commander deck, Scene Box or special bundle must say which; a Prerelease Pack may be the set's only one.
  if (!named && type !== "prerelease-pack" && type !== "starter") return "vague";
  if (!set && !named) return "vague";
  // "60-Card Theme Deck", "MTG 7TH Theme Deck": any theme deck of any set (one page held five of them, and eBay's of Urza's Saga; 2026-12-22).
  if (!set && type === "deck" && tokens.join() === "theme") return "vague";
  // A Starter Kit with no set is a yearly one ("Starter Kit 2023", "2021 Arena Starter Kit"): without its year it is any of them.
  if (!set && type === "starter" && !tokens.some((w) => /^(?:19|20)\d\d$/.test(w))) return "vague";
  const groupKey = sameProduct(`${type}|${set?.code ?? "-"}|${tokens.join("-")}`);
  if (CANCELLED.has(groupKey)) return "cancelled";
  const name = cleanName(title);
  return {
    groupKey,
    type,
    typeLabel: info.label,
    set,
    name,
    slugBase: slugify(name),
  };
}

/** The one product a set has of a type: its Play Booster Box, its Bundle. */
function setProduct(set: MtgSet, type: TypeKey): SealedIdentity {
  const { label } = TYPE_BY_KEY.get(type)!;
  return { groupKey: `${set.code}|${type}`, type, typeLabel: label, set, name: `${set.name} ${label}`, slugBase: slugify(`${set.slug} ${label}`) };
}

/** The box that holds a single booster ("Star Trek Play Booster Pack" -> its Play Booster Box); null for anything else. */
export function boxOfPack(id: SealedIdentity): SealedIdentity | null {
  const line = (Object.keys(PACK_OF) as Line[]).find((l) => PACK_OF[l] === id.type);
  return line && id.set ? setProduct(id.set, BOX_OF[line]) : null;
}

// Avatar's Commander's Bundle keeps the page its "Gift Bundle" listings made, under the name Wizards sells it by.
const CANONICAL_NAMES: Record<string, string> = {
  "special-bundle|tla|commander": "Avatar: The Last Airbender Commander's Bundle",
};

/** The fixed name of a curated product key, or null; the importer calls it on full runs. */
export function canonicalName(groupKey: string): string | null {
  return CANONICAL_NAMES[groupKey] ?? null;
}

export function isIdentity(x: SealedIdentity | Rejection): x is SealedIdentity {
  return typeof x === "object";
}

// A title that says English in a shop's own language ("Englisch", "Englische Version", "Inglés", "Anglais", "(Ang)", "(EN)", a flag).
export const SAYS_ENGLISH = /\b(?:english|englisch(?:e[nrs]?)?|ingl[eé]s|anglais|inglese|engels|engelsk|eng|ang)\b|[([]\s*en\s*[)\]]|\s-?\s*en\s*$|🇬🇧/i;

/** An option that is the English print: "Inglés", "englisch", "Kit / English", or the code alone ("EN", "ENG / Sealed"). */
export function isEnglishOption(option: string | null | undefined): boolean {
  return !!option && (SAYS_ENGLISH.test(option) || /(?:^|\/)\s*eng?\s*(?:\/|$)/i.test(option));
}

/**
 * The store's URL handle names another language where its title does not (2026-12-17, the One Piece wrong-cheapest audit run here
 * too): a Spanish shop's "Pokémon TCG: Pitch Black Elite Trainer Box" at /products/…-oscuridad-absoluta-…-spanish, a Canadian
 * shop's duplicated listings whose handles end in Chinese "copy" (副本, 复制) and are often another product. A title that says English
 * outranks a handle copied from the shop's other-language listing. Only refuses.
 */
export function foreignByHandle(url: string, title: string): boolean {
  const m = /\/products\/([^/?#]+)/.exec(url);
  if (!m) return false;
  let h = m[1];
  try {
    h = decodeURIComponent(h);
  } catch {}
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(h)) return true;
  if (SAYS_ENGLISH.test(title)) return false;
  const words = h.replace(/[-_+.]+/g, " ").toLowerCase();
  return new RegExp(LANG_NAMES, "i").test(words) || /(?<!\b(?:the|of|and|a|to))\s(?:jp|jpn|jap|kr|cn|de|fr|pt|nl|pl|vf)\s*$/.test(words);
}
