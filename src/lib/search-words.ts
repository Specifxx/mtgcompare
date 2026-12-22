// What people type for a sealed product in words its page does not say: Magic's own dictionary for the search. The rules are in
// lib/search-index.ts; this file holds only words: short forms ("cbb", "precon", "sld"), an older name for the same kind of product
// ("fat pack" for a Bundle), another name for a set ("lotr", "dr who", "ff7") and words that name no product ("factory sealed").
import { SETS } from "./sets";

/** What a card says about itself. */
export interface Named {
  name: string;
  productType: string;
  setCode: string | null;
}

/** Short forms of a product type, beyond the words of its label and as good as them. */
export const TYPE_ALIASES: Record<string, string[]> = {
  "Play Booster Box": ["pbb", "bb", "display"],
  "Play Booster Box Case": ["pbb", "bb"],
  "Collector Booster Box": ["cbb"],
  "Collector Booster Box Case": ["cbb"],
  "Draft Booster Box": ["dbb", "bb", "display"],
  "Set Booster Box": ["sbb", "bb", "display"],
  "Commander Deck": ["precon", "edh", "cmdr"],
  "Commander Deck Set": ["precon", "edh", "cmdr"],
  "Secret Lair Drop": ["sl", "sld"],
};

/** Spellings folded to one word before a query is split ("pre-release" → prerelease), and "spiderman" to the two words of the set's name. */
export const QUERY_PHRASES: [RegExp, string][] = [
  [/\bpre\s*-?\s*release/g, " prerelease "],
  [/\bpre\s*-?\s*orders?\b/g, " preorder "],
  [/\bfat\s*-?\s*p(?:acks?|ac|a)?\b/g, " fatpack "], // from "fat p" on, so that it is found while it is typed
  [/\bspiderm[ae]n\b/g, " spider man "],
  [/\bd\s*(?:&|and|n)\s*d\b/g, " dnd "],
  [/\b(bundle|prerelease|draft night)\s+box(?:es)?\b/g, " $1 "], // sold in a box, but not named one
  [/\bmh\s+(?=[123]\b)/g, " mh"],
];

/** The same word written another way, in names and queries alike. */
export const SPELLINGS: [RegExp, string][] = [
  [/\b40,000\b/g, "40000"], // Warhammer 40,000
  [/\bpre-release\b/g, "prerelease"],
];

// Words that say nothing about which product: every product here is Magic, sealed, and "&" is not a word of any name.
// Dropped from a query as whole words only ("ma" still finds "Marvel"); a query of nothing else ("magic cards") is every product.
export const STOP = new Set(["mtg", "magic", "gathering", "tcg", "sealed", "english", "and", "the", "trading", "card", "cards"]);

/**
 * Words that name no product, left out only when nothing has them with the rest: "new" is a word of New Capenna. "Set" and "gift"
 * are not among them: a Set Booster and a Gift Bundle are products of their own.
 */
export const FILLER = new Set(
  (
    "a an at by for from in is it my of on or to with near online shop store stores available stock " +
    "authentic brand exclusive factory genuine new official original real unopened " +
    "best buy cheap cheapest cost deal deals discount low lowest msrp order orders preorder price prices rrp sale sales value " +
    "count ct date edition game release series " +
    "australia canada europe uk usa"
  ).split(" "),
);

/** The three-letter words one wrong letter may hide ("booster bix"): any other three letters mean what they say. */
export const SHORT = new Set(["box"]);

/** Another name for a whole kind of product. */
const TYPE_WORDS: Record<string, string[]> = {
  "Play Booster Box": ["pb"],
  "Play Booster Pack": ["pb"],
  "Collector Booster Box": ["cb", "display"],
  "Collector Booster Box Case": ["cb"],
  "Collector Booster Pack": ["cb"],
  "Jumpstart Booster Box": ["display"],
  Bundle: ["fatpack"],
  "Commander Deck": ["preconstructed"],
  "Prerelease Pack": ["kit"],
};

/** Another name for a product, by its own (as plain words, lib/search-index.ts `words`). */
const NAME_WORDS: [RegExp, string[]][] = [
  // The four Final Fantasy Commander decks, each made from one game; its number is in Roman figures in a name, when it is there.
  [/\brevival trance\b/, ["6", "vi", "ff6", "ffvi"]],
  [/\blimit break\b/, ["7", "vii", "ff7", "ffvii"]],
  [/\bcounter blitz\b/, ["10", "x", "ff10", "ffx"]],
  [/\bscions spellcraft\b/, ["14", "xiv", "ff14", "ffxiv"]],
  [/\bdungeons dragons\b/, ["dnd"]],
  [/\bfrom the vault\b/, ["ftv"]],
];

/** Another name for a set. */
const SET_WORDS: Record<string, string[]> = {
  fin: ["ff"],
  ltr: ["lotr"],
  tmt: ["tmnt"],
  tla: ["atla"],
  who: ["dr"],
  // The two sets made with Dungeons & Dragons.
  afr: ["dungeons", "dragons", "dnd"],
  clb: ["dungeons", "dragons", "dnd"],
};

/** The words a product answers to though its page does not say them. `line` is its name as plain words. */
export function otherWords(p: Named, line: string): string[] {
  return [...(TYPE_WORDS[p.productType] ?? []), ...NAME_WORDS.flatMap(([re, ws]) => (re.test(line) ? ws : [])), ...((p.setCode && SET_WORDS[p.setCode]) || [])];
}

const BEYOND = new Set(SETS.filter((s) => s.series === "Universes Beyond").map((s) => s.code));

/** The series a product's set belongs to, where people search by it: "universes beyond" is every set of another world. */
export function seriesName(p: Named): string {
  return p.setCode && BEYOND.has(p.setCode) ? "Universes Beyond" : "";
}
