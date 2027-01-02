// What a search box finds among single cards besides the cards themselves: the SETS a query names ("delta reign", "151", "obf", "sv3") and
// the name a mistyped word meant ("charzard"). Pure, and the same file on DexCompare, MTG Compare and the sealed card sites; the game's own words are in
// lib/card-prices.ts (DexCompare) and lib/cards.ts (MTG Compare). DECISIONS.md, 2027-01-02.
export interface FindSet {
  slug: string;
  name: string;
  abbr: string | null;
  cards: number;
  released: string | null;
}
export interface SetHit {
  slug: string;
  /** The set's name without its code ("SV03: Obsidian Flames" is "Obsidian Flames"). */
  name: string;
  cards: number;
  released: string | null;
  /** The whole query is this set's name or code. */
  exact: boolean;
}

const fold = (s: string): string =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "SV03" and "sv3" are one code; so are "ME06" and "me6". */
export const codeKey = (s: string): string => s.toLowerCase().replace(/^([a-z]+)0+(?=\d)/, "$1");
const CODE_PREFIX = /^([A-Z]{1,5}\d{0,3}(?:pt5|\.5)?)(?::| -) (?=\S)/;
export const withoutCode = (name: string): string => name.replace(CODE_PREFIX, "").trim();

/** Every code a set goes by: TCGplayer's abbreviation and the code in front of its name when that names one set ("SV03", never "SV" or "SM"). */
export function setCodes(s: { name: string; abbr: string | null }): string[] {
  const inName = CODE_PREFIX.exec(s.name)?.[1];
  return [...new Set([s.abbr, inName && /\d/.test(inName) ? inName : null].filter((c): c is string => !!c).map(codeKey))];
}

// Words round a set's name that say nothing about which set: "obsidian flames card list", "bloomburrow prices".
const ROUND = new Set("all card cards checklist complete every in list magic mtg of pokemon price prices set sets singles tcg the value values".split(" "));

/** The sets a query names, best first: the whole name or code, then names that start with it, then names holding every word. */
export function findSets(sets: readonly FindSet[], query: string, limit = 2): SetHit[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const bare = q.split(" ").filter((w) => !ROUND.has(w)).join(" ");
  const asked = [...new Set([q, bare].filter((x) => x.length >= 2))];
  const found: { s: FindSet; score: number }[] = [];
  for (const s of sets) {
    if (!s.cards) continue;
    const full = fold(s.name);
    const plain = fold(withoutCode(s.name));
    const codes = setCodes(s);
    let score = 0;
    for (const a of asked) {
      if (plain === a || full === a) score = Math.max(score, 5);
      else if (codes.includes(codeKey(a))) score = Math.max(score, 4);
      else if (a.length < 3) continue;
      else if (plain.startsWith(a)) score = Math.max(score, 3);
      else {
        const have = full.split(" ");
        if (a.split(" ").every((w, i, all) => have.some((h) => (i === all.length - 1 && w.length >= 3 ? h.startsWith(w) : h === w)))) score = Math.max(score, 2);
      }
    }
    if (score) found.push({ s, score });
  }
  // One letter group can be many promo sets ("PR"): a code that names more than three names none.
  const byCode = found.filter((f) => f.score === 4).length;
  // "151" is the one set whose name ends in it, as people call it.
  const number = /^\d{2,4}$/.test(bare) ? found.filter((f) => f.score === 2 && fold(f.s.name).endsWith(` ${bare}`)) : [];
  if (number.length === 1) number[0].score = 4;
  return found
    .filter((f) => f.score !== 4 || byCode <= 3)
    .sort((a, b) => b.score - a.score || (b.s.released ?? "").localeCompare(a.s.released ?? "") || b.s.cards - a.s.cards)
    .slice(0, limit)
    .map(({ s, score }) => ({ slug: s.slug, name: withoutCode(s.name), cards: s.cards, released: s.released, exact: score >= 4 }));
}

/** Edits between two words (a swap of neighbours is one), or `max` + 1 once it must be more than `max`. */
function edits(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two: number[] = [];
  let one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    two = one;
    one = row;
  }
  return one[b.length];
}

/** How often each word of five letters or more stands in the card names: what a mistyped word is held against. */
export function nameWords(names: Iterable<string>): Map<string, number> {
  const n = new Map<string, number>();
  for (const name of names) for (const w of fold(name).split(" ")) if (w.length >= 5 && !/\d/.test(w)) n.set(w, (n.get(w) ?? 0) + 1);
  return n;
}

/** The query with its mistyped words put right ("charzard 4/102" is "charizard 4/102"), or null when nothing is near enough. Ask only after a search found nothing. */
export function fixQuery(words: ReadonlyMap<string, number>, query: string): string | null {
  let changed = false;
  const out = query
    .trim()
    .split(/\s+/)
    .map((raw) => {
      const w = fold(raw);
      if (w.length < 5 || /[\d ]/.test(w) || words.has(w)) return raw;
      const max = w.length >= 7 ? 2 : 1;
      let best: { w: string; d: number; n: number } | null = null;
      for (const [have, n] of words) {
        if (have[0] !== w[0]) continue;
        const d = edits(w, have, max);
        if (d <= max && (!best || d < best.d || (d === best.d && n > best.n))) best = { w: have, d, n };
      }
      if (!best) return raw;
      changed = true;
      return best.w;
    })
    .join(" ");
  return changed ? out : null;
}
