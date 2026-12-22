// The browse index and the search over it. Pure (no database, no React): the /api/browse route builds the index on the server,
// and the header typeahead, the browse grid's filters and the recently-viewed rail read it in the browser (lib/index-client.ts).
//
// One index per region: every COMPARABLE product (what /<region>/sealed lists) as CompactCard tuples, in the browse page's
// "relevance" order. It is an ISR route handler, so it is read from the database once per region per import (the importer's
// revalidatePath purges it with the pages) and served from the CDN in between. A keystroke never reaches the database.
import { cardOpen, compactCard } from "./compact";
import type { ProductCardData } from "./data";
import { INDEX_VERSION, type BrowseIndex } from "./index-client";
import { isRegion, type Region } from "./regions";
import { PRODUCT_TYPES } from "./sealed-title";
import { FILLER, otherWords, QUERY_PHRASES, seriesName, SHORT, SPELLINGS, STOP, TYPE_ALIASES } from "./search-words";
import { SETS } from "./sets";

// ─── Relevance: the browse order ───────────────────────────────────────────────
// One definition for the SQL that pages /<region>/sealed (lib/browse-data.ts marketPage, ORDER BY with array_position over these
// two arrays) and the browser that sorts the index (BrowseGrid): open first, then the newest set, then the chase products first
// (PRODUCT_TYPES order), then name and slug in code-point order (the SQL sorts them COLLATE "C"), so a page is the same rows in the
// same order wherever it is computed.

/** Set codes, newest release first (sets.ts order breaks a tie: Foundations Jumpstart before Foundations). */
export const SET_CODES_NEWEST_FIRST: string[] = SETS.map((s, i) => ({ s, i }))
  .sort((a, b) => b.s.releaseDate.localeCompare(a.s.releaseDate) || a.i - b.i)
  .map(({ s }) => s.code);

/** Product type labels in display rank (PRODUCT_TYPES order: Play and Collector Booster Boxes first). */
export const TYPE_LABELS_BY_RANK: string[] = PRODUCT_TYPES.map((t) => t.label);

const SET_POS = new Map(SET_CODES_NEWEST_FIRST.map((c, i) => [c, i]));
const TYPE_POS = new Map(TYPE_LABELS_BY_RANK.map((l, i) => [l, i]));
// Not Infinity: Infinity − Infinity is NaN, which breaks a comparator. Unknown sorts last, as NULLS LAST does in the SQL.
const LAST = Number.MAX_SAFE_INTEGER;
export const setPosition = (code: string | null | undefined): number => (code ? SET_POS.get(code) ?? LAST : LAST);
export const typePosition = (label: string): number => TYPE_POS.get(label) ?? LAST;

/** Compare by Unicode code point, as Postgres orders text COLLATE "C" (UTF-8 bytes). JS `<` compares UTF-16 units instead. */
export function codePointCompare(a: string, b: string): number {
  if (a === b) return 0;
  let i = 0;
  while (i < a.length && i < b.length && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  if (i === a.length) return -1;
  if (i === b.length) return 1;
  return a.codePointAt(i)! - b.codePointAt(i)!;
}

type RelevanceKey = Pick<ProductCardData, "slug" | "name" | "productType" | "setCode" | "inStockStores" | "marketplaceOpen">;

/** The browse page's "Recommended" order. marketPage's ORDER BY is this, in SQL. */
export function relevanceCompare(a: RelevanceKey, b: RelevanceKey): number {
  return (
    Number(cardOpen(b)) - Number(cardOpen(a)) ||
    setPosition(a.setCode) - setPosition(b.setCode) ||
    typePosition(a.productType) - typePosition(b.productType) ||
    codePointCompare(a.name, b.name) ||
    codePointCompare(a.slug, b.slug)
  );
}

// ─── The index ─────────────────────────────────────────────────────────────────
// Its shape (BrowseIndex, INDEX_VERSION, isBrowseIndex) lives in lib/index-client.ts, the light half every page's search box loads;
// re-exported here with the rest of the search API.
export { BROWSE_QUERY_EVENT, INDEX_VERSION, isBrowseIndex, isBrowsePath, searchHref, searchOptions } from "./index-client";
export type { BrowseIndex, SearchOption } from "./index-client";

export function buildIndex(region: Region, cards: readonly ProductCardData[], checkedAt: Date | null): BrowseIndex {
  return { v: INDEX_VERSION, region, checkedAt: checkedAt ? checkedAt.toISOString() : null, rows: [...cards].sort(relevanceCompare).map(compactCard) };
}

/**
 * GET /api/browse/<region>, minus Next: a 404 for anything but the seven regions, else the index `load` builds. The route file
 * (src/app/api/browse/[region]/route.ts) wires it to the database; tests call it with a fake loader. Standard Response, so this
 * module stays importable in the browser.
 */
export async function browseIndexResponse(regionParam: string, load: (region: Region) => Promise<BrowseIndex>): Promise<Response> {
  if (!isRegion(regionParam)) {
    return new Response(JSON.stringify({ error: "unknown region" }), { status: 404, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  const body = await load(regionParam);
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": INDEX_CACHE_CONTROL } });
}

/**
 * The index's Cache-Control: the header Next gives every ISR page of this site (revalidate = 86400), which `next start` leaves off
 * a route handler. The CDN keeps it a day or until the importer's revalidatePath purges it; the browser asks again on its next page
 * load (within one, lib/index-client.ts keeps it in memory).
 */
export const INDEX_CACHE_CONTROL = "s-maxage=86400, stale-while-revalidate";

// ─── Search ────────────────────────────────────────────────────────────────────
// Every word typed must match the product: its name, its type, its set's name and code, the words collectors use for them ("pbb",
// "cbb", "precon", "sld") and other names for it ("fat pack" for a Bundle, "lotr", "universes beyond" for a set of another world; the
// words are in lib/search-words.ts). A word matches the start of a word ("dragon" → Tarkir: Dragonstorm), and from three letters on,
// anywhere ("storm" → Dragonstorm). Accents and apostrophes never matter ("assassins creed" finds Assassin's Creed).
//
// When no product has every word (findProducts), in this order: without the words that name no product ("cheap", "factory sealed");
// with a typo put right or a missing space put back, which the page says; and last the products that have most of the words, which the
// page calls the closest and never counts as found.

/** Lower case, accents stripped (NFKD without the combining marks). */
export function foldText(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const APOSTROPHES = /['’‘`´]/g;

function words(s: string): string[] {
  let t = foldText(s.replace(APOSTROPHES, ""));
  for (const [re, to] of SPELLINGS) t = t.replace(re, to);
  return t.split(/[^a-z0-9]+/).filter(Boolean);
}

function allQueryWords(q: string): string[] {
  let s = foldText(q.replace(APOSTROPHES, ""));
  for (const [re, to] of QUERY_PHRASES) s = s.replace(re, to);
  return words(s);
}

/** A query as the words every product must match. */
export function queryWords(q: string): string[] {
  const all = allQueryWords(q);
  const kept = all.filter((w) => !STOP.has(w));
  return kept.length ? kept : all;
}

/** "boxes" → "box", "precons" → "precon", "decks" → "deck": a plural typed for a singular label. */
function singular(w: string): string | null {
  let one = SINGULARS.get(w);
  if (one === undefined) {
    one = w.length < 4 ? null : /(?:x|s|z|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : null;
    SINGULARS.set(w, one);
  }
  return one;
}
const SINGULARS = new Map<string, string | null>(); // asked for every word of every product at every letter typed

/** Words in a row, plurals as singulars: "Commander Decks" and "commander deck" are the same line. */
const plain = (ws: readonly string[]) => ` ${ws.map((w) => singular(w) ?? w).join(" ")}`;

interface Entry {
  /** Its name as plain words in the singular, for a query typed the way it is written. */
  line: string;
  /** Its own words: name, type, set name and set code. */
  tokens: string[];
  hay: string;
  setTokens: string[];
  typeTokens: string[];
  /** Other names for it, and its series (lib/search-words.ts). */
  other: string[];
  series: string[];
  /** The kind of product, each way people name it: "commander deck", "precon". */
  kinds: string[][];
}

// Built once per card object (the index's cards live for the page session).
const ENTRIES = new WeakMap<ProductCardData, Entry>();
const SET_NAME = new Map(SETS.map((s) => [s.code, s.name]));
const SET_NAMES = SETS.map((s) => ({ code: s.code, name: words(s.name) }));
/** Words of set names, where a plural is another product: "secrets" is Secrets of Strixhaven, not a Secret Lair Drop. */
const SET_NAME_WORDS = new Set(SET_NAMES.flatMap((s) => s.name));

function entry(p: ProductCardData): Entry {
  let e = ENTRIES.get(p);
  if (!e) {
    const nameTokens = words(p.name);
    const line = nameTokens.join(" ");
    const setTokens = words(p.setCode ? SET_NAME.get(p.setCode) ?? "" : "");
    const typeTokens = [...words(p.productType), ...(TYPE_ALIASES[p.productType] ?? [])];
    const tokens = [...new Set([...nameTokens, ...typeTokens, ...setTokens, ...words(p.setCode ?? "")])];
    e = {
      line: plain(nameTokens),
      tokens,
      hay: ` ${tokens.join(" ")}`,
      setTokens,
      typeTokens,
      other: otherWords(p, line),
      series: words(seriesName(p)),
      kinds: [words(p.productType).filter((w) => !STOP.has(w)), ...(TYPE_ALIASES[p.productType] ?? []).map((w) => [w])],
    };
    ENTRIES.set(p, e);
  }
  return e;
}

/** How a product has a word of the query, best first: SERIES only as the name of its series, NONE not at all. */
const WHOLE = 6; // a word of its own
const FORM = 5; // …in the plural or the singular, where that is another set's name
const OTHER = 4; // another name for it
const START = 3; // the start of a word
const OTHER_START = 2; // …of another name
const INSIDE = 1; // part of a word, from three letters on
const SERIES = 0;
const NONE = -1;

function startsOneOf(w: string, tokens: readonly string[]): boolean {
  const one = singular(w);
  return tokens.some((t) => t.startsWith(w) || (!!one && t.startsWith(one)));
}

/** Is `w` one of these words, or its plural or singular? */
function oneOf(w: string, tokens: readonly string[]): boolean {
  const one = singular(w);
  return tokens.some((t) => t === w || t === one || singular(t) === w);
}

function grade(w: string, e: Entry): number {
  if (e.tokens.includes(w)) return WHOLE;
  if (oneOf(w, e.tokens)) return SET_NAME_WORDS.has(w) ? FORM : WHOLE;
  if (oneOf(w, e.other)) return OTHER;
  if (startsOneOf(w, e.tokens)) return START;
  // Of the names a page does not say, three letters or more: "pr" is not yet "prerelease".
  if (w.length >= 3 && startsOneOf(w, e.other)) return OTHER_START;
  if (w.length >= 3 && e.hay.includes(w)) return INSIDE;
  return oneOf(w, e.series) || (w.length >= 3 && startsOneOf(w, e.series)) ? SERIES : NONE;
}

/** How well a product has the words of a query, all of them together. */
function fitOf(grades: readonly number[], ws: readonly string[], e: Entry): number {
  // Found by its series: a word of the series that happens to be in its name too earns it nothing.
  const series = grades.includes(SERIES);
  return grades.reduce((sum, g, i) => sum + (g > SERIES && !(series && oneOf(ws[i], e.series)) ? g : 0), 0);
}

/** Does the word name the product's kind? "commander" does, "secrets" is a word of Secrets of Strixhaven, not of Secret Lair Drop. */
function ofKind(w: string, e: Entry): boolean {
  return e.typeTokens.includes(w) || (!SET_NAME_WORDS.has(w) && oneOf(w, e.typeTokens));
}

/** Does the product match every word of the query? */
export function matchesQuery(p: ProductCardData, ws: readonly string[]): boolean {
  if (!ws.length) return false;
  const e = entry(p);
  return ws.every((w) => grade(w, e) !== NONE);
}

/**
 * Every product with all of `ws`, best first: the products that have them in their own words before those found by their series;
 * buyable now first; for one word, the kind of product it names ("commander" → Commander Decks before a Commander Masters box), then
 * the set it names ("dragon" → Tarkir: Dragonstorm); the closer the words fit, the better ("secrets" is a word of its own in Secrets
 * of Strixhaven, a plural in "Secret Lair"); then a name that says them in that order; then the products whose SET the query names (the
 * more of its words, the better: "marvel super" → Marvel Super Heroes' products before a Marvel's Spider-Man one); then the newest
 * set; within a set the chase products first (a set's booster boxes before its packs, so "bloomburrow" lists the box, not eight
 * packs), and the cheaper first; then name.
 */
function searchWith(cards: readonly ProductCardData[], ws: readonly string[], q: string): ProductCardData[] {
  if (!ws.length) return [];
  const all = allQueryWords(q);
  const line = all.length > 1 ? plain(all) : null;
  const one = ws.length === 1;
  const hits: { p: ProductCardData; own: boolean; fit: number; asTyped: boolean; setHits: number; kind: boolean }[] = [];
  for (const p of cards) {
    const e = entry(p);
    const grades = ws.map((w) => grade(w, e));
    if (grades.includes(NONE)) continue;
    hits.push({
      p,
      own: !grades.includes(SERIES),
      fit: fitOf(grades, ws, e),
      asTyped: !!line && e.line.includes(line),
      setHits: ws.filter((w) => startsOneOf(w, e.setTokens) && !ofKind(w, e)).length,
      kind: one && ofKind(ws[0], e),
    });
  }
  hits.sort(
    (a, b) =>
      Number(b.own) - Number(a.own) ||
      Number(cardOpen(b.p)) - Number(cardOpen(a.p)) ||
      Number(b.kind) - Number(a.kind) ||
      (one ? b.setHits - a.setHits : 0) ||
      b.fit - a.fit ||
      Number(b.asTyped) - Number(a.asTyped) ||
      b.setHits - a.setHits ||
      withinSearch(a.p, b.p),
  );
  return hits.map((h) => h.p);
}

/** Every product, buyable now first, then the newest set: for a query that names none ("magic cards"). */
const everything = (cards: readonly ProductCardData[]) => [...cards].sort((a, b) => Number(cardOpen(b)) - Number(cardOpen(a)) || withinSearch(a, b));

const price = (p: ProductCardData) => (cardOpen(p) && p.lowestPriceCents != null ? p.lowestPriceCents : LAST);

function withinSearch(a: ProductCardData, b: ProductCardData): number {
  return (
    setPosition(a.setCode) - setPosition(b.setCode) ||
    typePosition(a.productType) - typePosition(b.productType) ||
    price(a) - price(b) ||
    codePointCompare(a.name, b.name) ||
    codePointCompare(a.slug, b.slug)
  );
}

/** Letters to insert, delete, change or swap to turn `a` into `b`; `max` + 1 once it is more than `max`. Pure. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      best = Math.min(best, d[i][j]);
    }
    if (best > max) return max + 1;
  }
  return d[a.length][b.length];
}

/** Every word a product may be found by, and how many products have it. Once per index. */
const VOCABULARY = new WeakMap<readonly ProductCardData[], Map<string, number>>();
function vocabulary(cards: readonly ProductCardData[]): Map<string, number> {
  let v = VOCABULARY.get(cards);
  if (!v) {
    v = new Map();
    for (const p of cards) {
      const e = entry(p);
      for (const t of new Set([...e.tokens, ...e.other, ...e.series])) v.set(t, (v.get(t) ?? 0) + 1);
    }
    VOCABULARY.set(cards, v);
  }
  return v;
}

const digits = (w: string) => w.replace(/\D/g, "");

/** `w` as two or three words of the catalogue typed without a space ("secretlair", "boosterbox"). */
function split(w: string, vocab: Map<string, number>, parts: number): string[] | null {
  for (let i = w.length - 2; i >= 2; i--) {
    const left = w.slice(0, i);
    const right = w.slice(i);
    if (!vocab.has(left)) continue;
    if (vocab.has(right)) return [left, right];
    const rest = parts > 2 ? split(right, vocab, parts - 1) : null;
    if (rest) return [left, ...rest];
  }
  return null;
}

/**
 * What a word the catalogue does not have may have been meant as, and how far off it is: a word one letter away (two in a word of
 * eight or more, and a figure is never a typo), the start of a longer one still being typed, or words typed without a space.
 */
function meant(w: string, vocab: Map<string, number>): Map<string, number> {
  let kept = MEANT.get(vocab);
  if (!kept) MEANT.set(vocab, (kept = new Map()));
  let out = kept.get(w);
  if (!out) kept.set(w, (out = readings(w, vocab)));
  return out;
}

// Each letter typed asks again for every word before it.
const MEANT = new WeakMap<Map<string, number>, Map<string, Map<string, number>>>();
function readings(w: string, vocab: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  const known = [...vocab.keys()];
  if (w.length < 3 || startsOneOf(w, known)) return out;
  const max = w.length >= 8 ? 2 : 1;
  for (const t of known) {
    if (w.length === 3 && !SHORT.has(t)) continue;
    const d = digits(t) === digits(w) ? editDistance(w, t, max) : max + 1;
    if (d <= max) out.set(t, d);
    else if (w.length >= 5 && t.length > w.length && digits(t.slice(0, w.length)) === digits(w) && editDistance(w, t.slice(0, w.length), 1) === 1) out.set(t, 1.5);
  }
  const apart = split(w, vocab, 3);
  if (apart) out.set(apart.join(" "), apart.length - 1);
  return out;
}

/** The query with its typos put right the way that needs the fewest letters changed and still names a product, or null. */
function respell(cards: readonly ProductCardData[], ws: readonly string[]): string | null {
  const vocab = vocabulary(cards);
  const options = ws.map((w) => meant(w, vocab));
  if (options.every((o) => !o.size)) return null;
  let least = Infinity;
  let found = new Map<string, number>();
  for (const p of cards) {
    const e = entry(p);
    let cost = 0;
    const out: string[] = [];
    for (let i = 0; i < ws.length && cost <= least; i++) {
      if (grade(ws[i], e) !== NONE) {
        out.push(ws[i]);
        continue;
      }
      let pick: string | null = null;
      let off = Infinity;
      for (const [t, d] of options[i]) {
        if (d > off || (d === off && pick && (vocab.get(t) ?? 0) <= (vocab.get(pick) ?? 0))) continue;
        if (!t.split(" ").every((x) => STOP.has(x) || oneOf(x, e.tokens) || oneOf(x, e.other) || oneOf(x, e.series))) continue;
        pick = t;
        off = d;
      }
      cost += off;
      if (pick) out.push(pick);
    }
    if (cost > least || cost === Infinity) continue;
    if (cost < least) {
      least = cost;
      found = new Map();
    }
    const line = out.join(" ");
    found.set(line, (found.get(line) ?? 0) + 1);
  }
  const best = [...found].sort((a, b) => b[1] - a[1] || codePointCompare(a[0], b[0]))[0];
  return best ? best[0] : null;
}

/**
 * The words with the typos put right that nothing in the catalogue starts with ("tarkr gift box" → tarkir gift box), when every word
 * but the figures can be: a word we cannot place ("racoons") says that the others may be right too, and only a long one with one
 * letter wrong is put right beside it ("bloomburow").
 */
function putRight(ws: readonly string[], vocab: Map<string, number>): string[] {
  const known = [...vocab.keys()];
  const read = ws.map((w): [string, number] | undefined =>
    /^\d+$/.test(w) || startsOneOf(w, known)
      ? [w, 0]
      : [...meant(w, vocab)].sort((a, b) => a[1] - b[1] || (vocab.get(b[0]) ?? 0) - (vocab.get(a[0]) ?? 0) || codePointCompare(a[0], b[0]))[0],
  );
  const all = read.every(Boolean);
  return read.flatMap((r, i) => (r && (all || r[1] === 0 || (r[1] === 1 && ws[i].length >= 8)) ? r[0].split(" ") : [ws[i]]));
}

/** The sets whose whole name is in the query; of two where one is part of the other, the longer ("Foundations Jumpstart", not "Foundations"). */
function setsNamed(ws: readonly string[]): Set<string> {
  const said = SET_NAMES.filter((s) => s.name.every((t) => oneOf(t, ws)));
  const partOf = (a: readonly string[], b: readonly string[]) => a.length < b.length && a.every((t) => oneOf(t, b));
  return new Set(said.filter((s) => !said.some((o) => partOf(s.name, o.name))).map((s) => s.code));
}

/** How many of the closest products a search keeps. */
export const CLOSEST_MAX = 24;

/**
 * For a query no product has every word of: the products with most of them, a rare word counting for more than a common one ("chocobo
 * collector booster box" → what has a Chocobo in it). First come the products whose set and kind the query names whole, whatever else
 * it says ("bloomburrow commander deck raccoons" → Bloomburrow's Commander Decks). A product needs a quarter of the query by that
 * measure, or to be the kind of product it names ("tibalt commander deck" → Commander Decks).
 */
function closestTo(cards: readonly ProductCardData[], query: readonly string[]): ProductCardData[] {
  const vocab = vocabulary(cards);
  const ws = [...new Set(putRight(query, vocab))].filter((w) => !STOP.has(w));
  if (query.length < 2 || !ws.length) return [];
  const sets = setsNamed(ws);
  const all = cards.map((p) => {
    const e = entry(p);
    const grades = ws.map((w) => grade(w, e));
    const has = grades.map((g, i) => g >= OTHER || g === SERIES || (ws[i].length >= 3 && g >= OTHER_START));
    const ofSet = !!p.setCode && sets.has(p.setCode);
    return {
      p,
      has,
      ofSet,
      named: ofSet && e.kinds.some((k) => k.every((t) => oneOf(t, ws))),
      kind: ws.some((w) => oneOf(w, e.typeTokens)),
      fit: fitOf(grades.map((g, i) => (has[i] ? g : NONE)), ws, e),
    };
  });
  const weight = ws.map((_, i) => Math.log(1 + cards.length / Math.max(1, all.filter((x) => x.has[i]).length)));
  const least = weight.reduce((sum, x) => sum + x, 0) / 4;
  return all
    .map((x) => ({ ...x, score: weight.reduce((sum, v, i) => sum + (x.has[i] ? v : 0), 0) }))
    .filter((x) => x.named || x.kind || x.score >= least)
    .sort(
      (a, b) =>
        Number(b.named) - Number(a.named) ||
        (Math.abs(a.score - b.score) > 1e-9 ? b.score - a.score : 0) ||
        Number(cardOpen(b.p)) - Number(cardOpen(a.p)) ||
        b.fit - a.fit ||
        Number(b.ofSet) - Number(a.ofSet) ||
        withinSearch(a.p, b.p),
    )
    .slice(0, CLOSEST_MAX)
    .map((x) => x.p);
}

export interface Found {
  /** Every product matching the query, best first. */
  products: ProductCardData[];
  /** The words they match, when a typo was put right ("bloomburrow" for "bloomburow"); the page says so. */
  fixed: string | null;
  /** When nothing matches: the products with most of the words, best first. Never counted as found. */
  closest: ProductCardData[];
}

function find(cards: readonly ProductCardData[], q: string): Found {
  const typed = queryWords(q);
  const found = (products: ProductCardData[], fixed: string | null = null, closest: ProductCardData[] = []): Found => ({ products, fixed, closest });
  if (!typed.length) return found([]);
  if (typed.every((w) => STOP.has(w))) return found(everything(cards));
  // As typed; without the empty words no product has ("cheap new capenna box" keeps its "new"); without any of them.
  const vocab = [...vocabulary(cards).keys()];
  const years = typed.filter((w) => /^20[12]\d$/.test(w));
  const empty = (w: string) => FILLER.has(w) || STOP.has(w) || years.includes(w);
  const tries = [typed, typed.filter((w) => !empty(w) || startsOneOf(w, vocab)), typed.filter((w) => !empty(w))].filter(
    (ws, i, all) => ws.length > 0 && (i === 0 || ws.length < all[i - 1].length),
  );
  // "bundle 2026" is every Bundle, but "commander deck 2020" is never a Commander 2021 one: a product that names a year names the right one.
  const ofYear = (p: ProductCardData) => {
    const own = years.length ? p.name.match(/\b20[12]\d\b/g) : null;
    return !own || own.some((y) => years.includes(y));
  };
  for (const ws of tries) {
    const products = searchWith(cards, ws, ws === typed ? q : ws.join(" ")).filter(ofYear);
    if (products.length) return found(products);
    // "in stock", "pre order": nothing but empty words names every product, not the ones with a word that starts like one of them.
    if (typed.every((w) => FILLER.has(w) || STOP.has(w))) return found(everything(cards));
  }
  for (const ws of tries) {
    const fixed = respell(cards, ws);
    const products = fixed ? searchWith(cards, queryWords(fixed), fixed).filter(ofYear) : [];
    if (products.length) return found(products, fixed);
  }
  return found([], null, closestTo(cards, tries[tries.length - 1]));
}

/** The search, its last answer kept: the box and the grid ask for the list, the correction and the closest of the same words. */
let last: { cards: readonly ProductCardData[]; q: string; found: Found } | null = null;
export function findProducts(cards: readonly ProductCardData[], q: string): Found {
  if (!last || last.cards !== cards || last.q !== q) last = { cards, q, found: find(cards, q) };
  return last.found;
}

/** Every product matching the query, best first (searchWith's order), a typo in it put right. */
export function searchCards(cards: readonly ProductCardData[], q: string): ProductCardData[] {
  return findProducts(cards, q).products;
}

/** "Did you mean": the query as it was read when a typo was put right, or null. */
export function suggestQuery(cards: readonly ProductCardData[], q: string): string | null {
  return findProducts(cards, q).fixed;
}

/** The typeahead's list: the best `limit` matches, how many there are in all, and with none the closest products. */
export function rankSearch(cards: readonly ProductCardData[], q: string, limit = 8): { products: ProductCardData[]; total: number; closest: ProductCardData[] } {
  const { products, closest } = findProducts(cards, q);
  return { products: products.slice(0, limit), total: products.length, closest: closest.slice(0, limit) };
}

/**
 * Where the query's words start in `text` (accents folded), for bold highlighting: [start, end) ranges in `text`'s own indices,
 * merged and sorted. Only word starts are marked, the way the list matches them.
 */
export function highlightRanges(text: string, q: string): [number, number][] {
  const ws = allQueryWords(q); // "mtg bloomburrow" marks "MTG" too, though it doesn't have to match
  if (!ws.length) return [];
  // Fold character by character so every folded index maps back to the original one ("é" folds to one "e", "ﬁ" to two letters).
  let folded = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; ) {
    const ch = String.fromCodePoint(text.codePointAt(i)!);
    const f = foldText(ch);
    for (let k = 0; k < f.length; k++) at.push(i);
    folded += f;
    i += ch.length;
  }
  at.push(text.length);
  const out: [number, number][] = [];
  const isWordStart = (i: number) => i === 0 || !/[a-z0-9]/.test(folded[i - 1]);
  for (const full of ws) {
    for (const w of [full, singular(full)]) {
      if (!w) continue;
      for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + 1)) {
        if (isWordStart(i)) out.push([at[i], at[i + w.length]]);
      }
    }
  }
  out.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: [number, number][] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}
