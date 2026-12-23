// English Magic: The Gathering releases whose SEALED product MTG Compare groups by set. Newest first.
//
// Codes are Scryfall's (lowercase); names and release dates are TCGplayer's group list as TCGCSV publishes it (the
// `publishedOn` of each group, read 2026-10-19 into the old MTG Compare's tests/fixtures/tcgcsv-groups.json), which matches
// Wizards' street dates. A release's Commander decks are filed under the main set (Commander: Bloomburrow → blb); a
// release's sub-sets (Commander: X, X: Eternal-Legal, Mystical Archive, Stellar Sights, …) never have sealed product of their
// own and are left out.
//
// ADDING A SET: add an entry at the top. `slug` is the URL (/au/sets/<slug>) and must never change once live. If stores title
// the set some other way, add an `aliases` regex source. `boosters` says which booster lines the set was sold in, which is how a
// bare "Booster Box" is read (see boosterKind() in sealed-title.ts): leave a line out and a title naming it is refused.
//
// NEW SETS ARRIVE BY THEMSELVES (2026-11-03): the sealed import adds Scryfall's upcoming sets to data/sets/discovered.json
// (lib/set-discovery.ts), merged into SETS below. Write a row here only to correct one (a store spelling that needs an alias, a
// name that needs a pattern, a booster line): the row replaces the discovered entry. Keep the slug the discovered entry had.

import discovered from "../../data/sets/discovered.json";
import type { DiscoveredSet } from "./set-discovery";

/** The booster lines a set was sold in. "play" replaced "draft" + "set" from Murders at Karlov Manor (February 2024). */
export type BoosterLine = "play" | "draft" | "set" | "collector" | "jumpstart";

export interface MtgSet {
  code: string;
  name: string;
  slug: string;
  series: string;
  releaseDate: string; // YYYY-MM-DD
  logo: string | null;
  /** Kept for the shape the pages read; no Magic set name is also a series name. */
  generic?: boolean;
  aliases?: string[]; // extra regex sources (case-insensitive, matched on the accent-folded title)
  /** Booster lines sold for the set (draft/set/play/collector/jumpstart). Undefined: none (Commander-only releases). */
  boosters?: BoosterLine[];
  /** Pokémon-era field (a set sold without a 36-pack box). Never set for Magic; kept so older readers compile. */
  noBoosterBox?: boolean;
  /** Overrides the set's name pattern (for names that are a prefix of another set's, like "Jumpstart"). */
  pattern?: string;
  /**
   * Shorter names a DISCOVERED set is also titled by ("Nauctis", "Darkhold Destiny"), plain words matched like the name itself
   * (lib/set-discovery.ts shortNames(), which refuses any part another Magic set's name contains). Hand-written sets use aliases.
   */
  shortNames?: string[];
}

const PLAY: BoosterLine[] = ["play", "collector"];
const DSC: BoosterLine[] = ["draft", "set", "collector"];

type Row = [code: string, name: string, date: string, series: string, boosters?: BoosterLine[]];

// Set Boosters began with Zendikar Rising (September 2020): Throne of Eldraine to Core Set 2021 sold Draft and Collector Boosters.
// Series: "Standard" (premier sets), "Universes Beyond", "Masters & Horizons", "Commander", "Supplemental".
const ROWS: Row[] = [
  // Announced: Wizards' Star Trek product page (read 2026-10-14) gives 13 November 2026.
  ["trk", "Star Trek", "2026-11-13", "Universes Beyond", PLAY],
  ["fra", "Reality Fracture", "2026-10-02", "Standard", PLAY],
  ["hob", "The Hobbit", "2026-08-14", "Universes Beyond", PLAY],
  ["msh", "Marvel Super Heroes", "2026-06-26", "Universes Beyond", [...PLAY, "jumpstart"]],
  ["sos", "Secrets of Strixhaven", "2026-04-24", "Standard", PLAY],
  ["tmt", "Teenage Mutant Ninja Turtles", "2026-03-06", "Universes Beyond", PLAY],
  ["ecl", "Lorwyn Eclipsed", "2026-01-23", "Standard", PLAY],
  ["tla", "Avatar: The Last Airbender", "2025-11-21", "Universes Beyond", PLAY],
  ["spm", "Marvel's Spider-Man", "2025-09-26", "Universes Beyond", PLAY],
  ["eoe", "Edge of Eternities", "2025-08-01", "Standard", PLAY],
  ["fin", "Final Fantasy", "2025-06-13", "Universes Beyond", PLAY],
  ["tdm", "Tarkir: Dragonstorm", "2025-04-11", "Standard", PLAY],
  ["dft", "Aetherdrift", "2025-02-14", "Standard", PLAY],
  ["inr", "Innistrad Remastered", "2025-01-24", "Masters & Horizons", PLAY],
  ["j25", "Foundations Jumpstart", "2024-11-15", "Supplemental", ["jumpstart"]],
  ["fdn", "Foundations", "2024-11-15", "Standard", PLAY],
  ["dsk", "Duskmourn: House of Horror", "2024-09-27", "Standard", PLAY],
  ["blb", "Bloomburrow", "2024-08-02", "Standard", PLAY],
  // Assassin's Creed sold "Beyond Boosters" (no play or draft line) and Collector Boosters.
  ["acr", "Assassin's Creed", "2024-07-05", "Universes Beyond", ["collector"]],
  ["mh3", "Modern Horizons 3", "2024-06-14", "Masters & Horizons", PLAY],
  ["otj", "Outlaws of Thunder Junction", "2024-04-19", "Standard", PLAY],
  ["pip", "Fallout", "2024-03-08", "Universes Beyond", ["collector"]],
  ["mkm", "Murders at Karlov Manor", "2024-02-09", "Standard", PLAY],
  ["rvr", "Ravnica Remastered", "2024-01-12", "Masters & Horizons", ["draft", "collector"]],
  ["lci", "The Lost Caverns of Ixalan", "2023-11-17", "Standard", DSC],
  ["who", "Doctor Who", "2023-10-13", "Universes Beyond", ["collector"]],
  ["woe", "Wilds of Eldraine", "2023-09-08", "Standard", DSC],
  ["cmm", "Commander Masters", "2023-08-04", "Commander", DSC],
  ["ltr", "The Lord of the Rings: Tales of Middle-earth", "2023-06-23", "Universes Beyond", [...DSC, "jumpstart"]],
  ["mat", "March of the Machine: The Aftermath", "2023-05-12", "Standard", ["set", "collector"]],
  ["mom", "March of the Machine", "2023-04-21", "Standard", DSC],
  ["one", "Phyrexia: All Will Be One", "2023-02-03", "Standard", DSC],
  ["dmr", "Dominaria Remastered", "2023-01-13", "Masters & Horizons", DSC],
  ["j22", "Jumpstart 2022", "2022-12-02", "Supplemental", ["jumpstart"]],
  ["bro", "The Brothers' War", "2022-11-18", "Standard", DSC],
  ["40k", "Warhammer 40,000", "2022-10-07", "Universes Beyond", ["collector"]],
  ["unf", "Unfinity", "2022-10-07", "Supplemental", DSC],
  ["dmu", "Dominaria United", "2022-09-09", "Standard", DSC],
  ["2x2", "Double Masters 2022", "2022-07-08", "Masters & Horizons", ["draft", "collector"]],
  ["clb", "Commander Legends: Battle for Baldur's Gate", "2022-06-10", "Commander", DSC],
  ["snc", "Streets of New Capenna", "2022-04-29", "Standard", DSC],
  ["neo", "Kamigawa: Neon Dynasty", "2022-02-18", "Standard", DSC],
  ["dbl", "Innistrad: Double Feature", "2022-01-28", "Supplemental", ["draft"]],
  ["vow", "Innistrad: Crimson Vow", "2021-11-19", "Standard", DSC],
  ["mid", "Innistrad: Midnight Hunt", "2021-09-24", "Standard", DSC],
  ["afr", "Adventures in the Forgotten Realms", "2021-07-23", "Standard", DSC],
  ["mh2", "Modern Horizons 2", "2021-06-18", "Masters & Horizons", DSC],
  ["stx", "Strixhaven: School of Mages", "2021-04-23", "Standard", DSC],
  ["tsr", "Time Spiral Remastered", "2021-03-19", "Masters & Horizons", ["draft", "collector"]],
  ["khm", "Kaldheim", "2021-02-05", "Standard", DSC],
  ["cmr", "Commander Legends", "2020-11-20", "Commander", ["draft", "collector"]],
  ["znr", "Zendikar Rising", "2020-09-25", "Standard", DSC],
  ["2xm", "Double Masters", "2020-08-07", "Masters & Horizons", ["draft"]],
  ["jmp", "Jumpstart", "2020-07-17", "Supplemental", ["jumpstart"]],
  ["m21", "Core Set 2021", "2020-07-03", "Standard", ["draft", "collector"]],
  ["iko", "Ikoria: Lair of Behemoths", "2020-04-24", "Standard", ["draft", "collector"]],
  ["thb", "Theros Beyond Death", "2020-01-24", "Standard", ["draft", "collector"]],
  ["eld", "Throne of Eldraine", "2019-10-04", "Standard", ["draft", "collector"]],
  ["c19", "Commander 2019", "2019-08-23", "Commander"],
  ["m20", "Core Set 2020", "2019-07-12", "Standard", ["draft"]],
  ["mh1", "Modern Horizons", "2019-06-14", "Masters & Horizons", ["draft"]],
  ["war", "War of the Spark", "2019-05-03", "Standard", ["draft"]],
  ["rna", "Ravnica Allegiance", "2019-01-25", "Standard", ["draft"]],
  ["uma", "Ultimate Masters", "2018-12-07", "Masters & Horizons", ["draft"]],
  ["grn", "Guilds of Ravnica", "2018-10-05", "Standard", ["draft"]],
  ["c18", "Commander 2018", "2018-08-10", "Commander"],
  ["m19", "Core Set 2019", "2018-07-13", "Standard", ["draft"]],
  ["bbd", "Battlebond", "2018-06-08", "Supplemental", ["draft"]],
  ["dom", "Dominaria", "2018-04-27", "Standard", ["draft"]],
  ["a25", "Masters 25", "2018-03-16", "Masters & Horizons", ["draft"]],
  ["rix", "Rivals of Ixalan", "2018-01-19", "Standard", ["draft"]],
];

function slugOf(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The hand-written sets above, alone (scripts/discover-sets.ts checks new sets against them). */
export const HAND_SETS: MtgSet[] = ROWS.map(([code, name, releaseDate, series, boosters]) => ({ code, name, slug: slugOf(name), series, releaseDate, logo: null, ...(boosters ? { boosters } : {}) }));

// Sets found by the sealed import in Scryfall's set list (lib/set-discovery.ts, data/sets/discovered.json), so a newly announced
// set's pre-orders are filed, and its pages appear, without anyone editing this file. A hand-written row with the same code wins.
const HAND_CODES = new Set(HAND_SETS.map((s) => s.code));
const HAND_SLUGS = new Set(HAND_SETS.map((s) => s.slug));
const FOUND: MtgSet[] = (discovered as DiscoveredSet[])
  .filter((d) => !HAND_CODES.has(d.code) && !HAND_SLUGS.has(d.slug))
  .map((d) => ({ code: d.code, name: d.name, slug: d.slug, series: d.series, releaseDate: d.releaseDate, logo: null, ...(d.boosters ? { boosters: d.boosters } : {}), ...(d.shortNames?.length ? { shortNames: d.shortNames } : {}) }));

/** Every set, newest first: the hand-written ones and the discovered ones. */
export const SETS: MtgSet[] = [...HAND_SETS, ...FOUND].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));

const SECRETS_OF = "(?:(?:(?:les|los|i)\\s*)?(?:secre?ts?|secretos|segreti)\\s*(?:of|de|di)|(?:die\\s*)?geheimnisse\\s*von)";

// Title spellings the plain set name doesn't cover (stores drop the subtitle, the "The", the "Universes Beyond:" or use the code).
const ALIASES: Record<string, string[]> = {
  trk: ["\\bstar\\s*trek\\b"],
  // "Secret of Strixhaven" (16 titles, 2026-12-22) and the set's Spanish, French and German names on an English print: all read as the
  // 2021 set, Strixhaven: School of Mages.
  sos: [`\\b(?:strixhaven\\s*[:-]?\\s*)?${SECRETS_OF}\\s*strixhe?aven\\b`],
  // "Lorywn Eclipsed Theme Decks" (enterthebattlefield), "Lorwyn Eclipsado Inglés", "Lorwyn éclipsé … EN" (2026-12-22).
  ecl: ["\\blor(?:wyn|ywn)\\s*:?\\s*(?:-\\s*)?eclips(?:ed|e|ado)\\b"],
  hob: ["\\bhobbit\\b"],
  // "Marvel Super Hero", "Marvel Super Heros", "Super Heroes - Jumpstart Booster Box" (2026-12-22).
  msh: ["\\bmarvel\\s*super\\s*hero(?:e?s)?\\b", "\\bsuper\\s*heroe?s\\b"],
  tmt: ["\\btmnt\\b", "\\bninja\\s*turtles\\b"],
  // "Avatar MTG - Jumpstart Booster Box", "Avatar The Last Air Bender" (2026-12-22).
  tla: [
    "\\bavatar\\s*[:,-]?\\s*(?:(?:la\\s*)?leyenda\\s*de\\s*aang|(?:der\\s*)?herr\\s*der\\s*elemente|(?:le\\s*)?dernier\\s*maitre\\s*de\\s*l'?\\s*air)\\b",
    "\\blast\\s*air\\s*bender\\b",
    "\\bavatar\\b(?!\\s*of\\b)",
  ],
  spm: ["(?<!\\bsuper\\s*heroes\\b.*)(?:\\bmarv[ae]ll?\\s*'?\\s*s?\\s*:?\\s*(?:-\\s*)?)?\\bspider\\s*-?\\s*man\\b(?!.*\\bsuper\\s*heroes\\b)"],
  // unpluggedgames (AU) drops "Realm": "Nauctis™: The Sunken PREMIUM Commander Deck". Tried before the short name "Nauctis", which would
  // leave "The Sunken" behind in the product name and file the deck on a page of its own.
  nau: [
    "\\bnauctis\\s*:?\\s*(?:-\\s*)?(?:(?:das\\s*)?versunkene\\s*reich|(?:le\\s*)?royaume\\s*des\\s*profondeurs|(?:the\\s*)?sunken\\s*realms)\\b",
    "\\bnauctis\\s*:?\\s*(?:the\\s*)?sunken\\b(?!\\s*realm)",
  ],
  // carddynasty (CA) misspells three of its Darkhold Destiny pre-orders and calls two more "Darkhold Fantasy" (2026-12-24).
  mdd: ["\\b(?:marvel(?:\\s*['’]?s)?\\s*:?\\s*(?:-\\s*)?)?(?:dark\\s*hold|drakhold)\\s*(?:destiny|fantasy)\\b"],
  // A name the shop misspells or lengthens is matched whole, or what is left of it becomes the product's own words: "Tarknir Dragonstorm
  // Commander Deck", "House of Horrors", "Dungeons & Dragons: Adventures in the Forgotten Realms" each had pages of their own (2026-12-22).
  tdm: ["\\btark\\w*\\s*:?\\s*(?:-\\s*)?dragonstorm\\b", "\\bdragonstorm\\b", "\\b(?:la\\s*)?dracotempesta\\b"],
  fin: ["\\bfinal\\s*fantasy\\b"],
  dsk: [
    "\\bduskmourn?e?\\s*:?\\s*(?:-\\s*)?(?:(?:the\\s*)?house\\s*of\\s*horrors?|haus\\s*des\\s*schreckens|(?:la\\s*)?casa\\s*degli\\s*orrori)\\b",
    "\\bhouse\\s*of\\s*horrors?\\s*[:-]?\\s*duskmourn\\b",
    "\\bduskmourn\\b",
    "\\b(?:la\\s*)?casa\\s*degli\\s*orrori\\b",
  ],
  acr: ["\\bassassin'?s?\\s*creed\\b"],
  otj: ["\\boutlaws?\\s*(?:of|at|on|in|from|von)\\s*(?:the\\s*)?thunder\\s*junction\\b", "\\bthunder\\s*junction\\b"],
  pip: ["\\bfallout\\b"],
  mkm: ["\\b(?:murder(?:s|er|ers)?|mord)\\s*(?:at?|in|of|on)\\s*(?:the\\s*)?karlov\\s*manor\\b", "\\bkarlov\\s*manor\\b"],
  lci: ["\\blost\\s*caverns\\b"],
  who: ["\\bdoctor\\s*who\\b"],
  // "Lord of the Rings Tales of MiddleEarth", "LOTR". The Hobbit is its own set (hob), named first by length.
  ltr: ["(?<!\\bhobbit\\b.*)\\blord\\s*of\\s*the\\s*rings\\b(?!.*\\bhobbit\\b)", "\\bta[lk]es\\s*of\\s*middle\\s*-?\\s*earth\\b", "\\bt?lotr\\b", "\\b(?:le\\s*)?seigneur\\s*des\\s*anneaux\\b(?:\\s*[:-]?\\s*chroniques\\s*de\\s*(?:la\\s*)?terre\\s*du\\s*milieu\\b)?"],
  // The set's packs are called Epilogue Boosters, and seven shops put the word on its Bundle too.
  mat: ["\\bmachines?\\s*:?\\s*(?:-\\s*)?the\\s*aftermath\\b", "\\b(?:l'?\\s*)?invasion\\s*des\\s*machines\\s*[:-]?\\s*(?:le\\s*)?jour\\s*d'?\\s*apres\\b", "\\bepilogue\\b"],
  one: ["\\ball\\s*will\\s*be\\s*one\\b"],
  bro: ["\\bbrother'?s'?\\s*war\\b"],
  "40k": ["\\bwarhammer\\b"],
  // Double Masters itself (2020) had no Collector Boosters ("replaced" by its VIP Edition, WPN says), so one that names them is 2022's.
  "2x2": ["\\b2x2\\b", "\\bdouble\\s*masters\\b(?=.*\\b(?:2022|collector)\\b)", "\\b2022\\s*(?:-\\s*)?double\\s*masters\\b"],
  clb: [
    "\\b(?:commander\\s*legends\\s*(?:2|ii)?\\s*:?\\s*(?:-\\s*)?)?(?:dungeons?\\s*(?:&|and|n)\\s*dragons?\\s*:?\\s*(?:-\\s*)?)?(?:the\\s*)?battle\\s*(?:for|of)\\s*(?:the\\s*)?baldur'?s\\s*gate\\b",
    "\\bcommander\\s*legends\\s*(?:2|ii)?\\s*:?\\s*(?:-\\s*)?baldur'?s\\s*gate\\b",
    "\\bbaldur'?s\\s*gate\\b",
  ],
  snc: ["\\bnew\\s*capenna\\b"],
  neo: ["\\bneon\\s*dynasty\\b"],
  dbl: ["\\bdouble\\s*feature\\b"],
  // "MTG - Dominaria Uni - Booster Draft" (goodiesstore, 3.80 euros on Dominaria's own pack; 2026-12-22).
  dmu: ["\\bdominaria\\s*uni\\b"],
  vow: ["\\bcrimson\\s*vow\\b"],
  mid: ["\\bmidnight\\s*hunt\\b"],
  afr: [
    "\\b(?:dungeons?\\s*(?:&|and|n)\\s*dragons?|d\\s*&\\s*d)\\s*:?\\s*(?:-\\s*)?(?:adventures?\\s*(?:in|into)\\s*(?:the\\s*)?)?forgotten\\s*realms\\b",
    "\\badventures?\\s*(?:in|into)\\s*(?:the\\s*)?forgotten\\s*realms\\b",
    "\\bforgotten\\s*realms\\b",
  ],
  // "Commander 2021 (Strixhaven)" decks are Strixhaven's; "Secrets of Strixhaven" is longer and is tried first.
  // Never in a title that names Secrets of Strixhaven anywhere ("Strixhaven: Secrets of Strixhaven - Theme Deck (Eerie)", 2026-12-22).
  // "Strixhaven Mages Bundle", "Strixhaven: School of Magic Bundle".
  stx: [`(?<!\\b${SECRETS_OF}\\s*(?:strixhe?aven\\b.*)?)\\bstrixhaven\\b(?:\\s*:?\\s*(?:school\\s*of\\s*)?(?:mages|magic)\\b)?(?!.*\\b${SECRETS_OF}\\s*strixhe?aven\\b)`, "\\bcommander\\s*2021\\b", "\\bscuola\\s*dei\\s*maghi\\b"],
  tsr: ["\\btime\\s*spiral\\s*:?\\s*remastered\\b"],
  "2xm": ["\\b2xm\\b"],
  m21: ["\\bm21\\b", "\\bcore\\s*(?:set\\s*)?2021\\b"],
  // "Commander 2020" decks were Ikoria's.
  iko: ["\\bikoria\\b", "\\bcommander\\s*2020\\b"],
  m20: ["\\bm20\\b", "\\bcore\\s*(?:set\\s*)?2020\\b"],
  mh1: ["\\bmh1\\b"],
  // "Modern Horizons II Collector Booster Box (pre-order)" (boardsandswords) named no set, so its four products had no price here (2026-12-24).
  mh2: ["\\bmodern\\s*horizons\\s*ii\\b"],
  mh3: ["\\bmodern\\s*horizons\\s*iii\\b"],
  m19: ["\\bm19\\b", "\\bcore\\s*(?:set\\s*)?2019\\b"],
  a25: ["\\ba25\\b"],
  uma: ["\\buma\\b"],
  // The five Foundations decks are sold again beside Reality Fracture, and 28 titles name both sets ("Reality Fracture - Foundations
  // Commander Deck Reign of Dragons"). Those are Foundations' (the pattern below refuses them for Reality Fracture), and here the other
  // name is taken out of what is left of the title.
  fdn: ["\\breality\\s*fracture\\b"],
  // Foundations Jumpstart whichever word comes first ("MTG Jumpstart Booster Box - Foundations"), and its French and German names on
  // an English print ("Booster Jumpstart - Magic : Fondation - EN", "Grundstein Jumpstart Booster (ENG)"; 2026-12-22).
  j25: ["\\b(?:foundations?|fondations?|grundstein)\\b.*\\bjump\\s*start\\b", "\\bjump\\s*start\\b.*\\b(?:foundations?|fondations?|grundstein)\\b"],
};
// Names that are a prefix of another set's name match only on their own.
const PATTERNS: Record<string, string> = {
  // Not "Jumpstart 2022", not "Foundations Jumpstart", not another set's Jumpstart boosters (those name their set first, and the
  // longer set name wins anyway).
  jmp: "\\bjump\\s*start\\b(?!\\s*(?:2022|2025|22|25)\\b)",
  // "Modern Horizons" alone: not 2 or 3.
  mh1: "\\bmodern\\s*horizons\\b(?!\\s*(?:2|3|ii|iii)\\b)",
  // "Dominaria" alone: not United or Remastered.
  dom: "\\bdominaria\\b(?!\\s*:?\\s*(?:united|uni|remastered)\\b)",
  // "Double Masters" alone: not 2022.
  "2xm": "\\bdouble\\s*masters\\b(?!\\s*2022\\b)",
  // "Foundations" alone: not Foundations Jumpstart.
  fdn: "\\bfoundations\\b(?!\\s*:?\\s*-?\\s*jump\\s*start\\b)",
  // "Reality Fracture" alone: not the Foundations decks sold beside it.
  fra: "(?<!\\bfoundations\\b.*)\\breality\\s*fracture\\b(?!.*\\bfoundations\\b)",
  // "Commander Legends" alone: not Battle for Baldur's Gate.
  cmr: "\\bcommander\\s*legends\\b(?!\\s*:?\\s*-?\\s*battle\\b)",
  // "March of the Machine" alone: not The Aftermath.
  // "March of the Machines", "March or the Machines" (2026-12-22).
  mom: "\\bmarch\\s*o[fr]\\s*the\\s*machines?\\b(?!\\s*:?\\s*-?\\s*(?:the\\s*)?aftermath\\b)",
};
for (const s of SETS) {
  if (ALIASES[s.code]) s.aliases = ALIASES[s.code];
  if (PATTERNS[s.code]) s.pattern = PATTERNS[s.code];
}

export const SET_BY_CODE = new Map(SETS.map((s) => [s.code, s]));
export const SET_BY_SLUG = new Map(SETS.map((s) => [s.slug, s]));

export const SERIES_ORDER = ["Standard", "Universes Beyond", "Masters & Horizons", "Commander", "Supplemental"];
