// The catalogue sweep: eBay listings for (nearly) EVERY product the site lists, inside the daily call budget.
//
// One search per product costs one Browse call per (marketplace, product): ~12,000 keys against ~2,500 calls a day, so
// most products never had listings of their own. The sweep turns that round: it pages through a handful of BROAD searches
// per marketplace ("MTG play booster box", "MTG commander deck", …) 200 listings a call, runs every listing through the
// repo's own classifier (sealed-title.ts identify(), the one the store import files products with), and hands it to the
// product it IS. One call can feed dozens of products; a marketplace's whole sealed catalogue on eBay is a few hundred calls.
//
// PURE apart from the injected page fetcher: the importer (ebay-import.ts) supplies the fetch (reserved, retried and
// circuit-broken like every other search) and writes the feeds; tests/ run it with fakes.
//
// Hot sets first (sweepWithHot): each marketplace's sweep starts with a HOT PASS, one search per (hot set, product type the
// catalogue has for it), "MTG star trek play booster box", "MTG hobbit collector booster box"…, in the owner's order
// (popular.ts HOT_SETS), paged like any other query; it may spend at most HOT_SHARE (half) of the marketplace's share, and the
// general queries (SWEEP_QUERIES) get the rest. Both passes feed the same collector, so a general page gains nothing for a product
// the hot pass already filled and stops sooner.
//
// Matching (matchListing):
//   • a SET product (booster box, bundle, case…): the listing's group key IS the product's;
//   • a collection, tin, blister or deck: same type; the sets do not disagree (either may be unnamed); every identifying word
//     of the product is in the listing; and any OTHER word of the listing names no product of that type anywhere in the
//     catalogue (seller filler like "fast" or "nib" is fine, "super" or "mini" or another deck's name is not: that listing is a
//     different product). The most specific product wins; a tie between two products is refused.
//   • the listing is ONE unit (no lots, no "x2"), not pre-sale / dented / opened (SEALED_NOISE), not used, and at or over the
//     type's price floor.
import { MAX_SEARCH_DEPTH, type SearchSpec } from "./ebay-api";
import { feedReference, parseFeedKey, type FeedItem, type MarketplaceId } from "./ebay-context";
import { baseItem, EBAY_NOISE, groupParts, lowestPriceFirst, plainBundleKey, relevantToProduct, sealedIdentity, typeFloor } from "./ebay-normalise";
import { notNewCondition, refusedForType, refusedListing } from "./ebay-rules";
import type { PlanRow, StoredItem } from "./ebay-store";
import { HOT_SET_QUERY, HOT_SETS } from "./popular";
import { identify, isIdentity, normalizeTitle, PRODUCT_TYPES, TYPE_BY_KEY, TYPE_BY_LABEL, type TypeKey } from "./sealed-title";
import { MARKETPLACE_OF_REGION } from "./ebay-context";
import type { Region } from "./regions";
import { SETS, SET_BY_CODE } from "./sets";

/** Listings per sweep call (the Browse API's maximum). */
export const SWEEP_PAGE = 200;
/** Listings kept per product feed (the product strip shows 6; one spare). */
export const SWEEP_KEEP = 8;
/** A product with fewer accepted listings than this still "gains" from a page (the paging keeps going while pages gain). */
export const GAIN_TARGET = 6;
/** A query stops after this many pages in a row that gained nothing (after its first SWEEP_MIN_PAGES pages). */
export const DRY_PAGES = 2;
export const SWEEP_MIN_PAGES = 2;

export interface SweepQuery {
  key: string;
  /** Without "MTG": the sweep prefixes it. */
  q: string;
  /** The product types this query is FOR (its price floor is the lowest of theirs). Any type it finds is still matched. */
  types: readonly TypeKey[];
  /** A price band (the marketplace's currency): a deep search split so each band's results fit eBay's 10,000-deep limit. */
  minPrice?: number;
  maxPrice?: number;
}

/**
 * The broad searches, per marketplace. Each word is required (eBay ANDs the keywords); the classifier sorts out the rest.
 * Measured 2026-10-11 (scripts/ebay-sweep-probe.ts, 60 calls): a bare "collection" or "deck" is mostly loose-card lots
 * (800,000 US results, ~12 products gained a page), so collections and decks are searched by the words their products use.
 * Every query pages only while it keeps finding listings for products that need them (sweepMarketplace).
 */
export const SWEEP_QUERIES: readonly SweepQuery[] = [
  { key: "play-box", q: "play booster box", types: ["play-booster-box", "play-booster-box-case"] },
  { key: "collector-box", q: "collector booster box", types: ["collector-booster-box", "collector-booster-box-case"] },
  { key: "draft-box", q: "draft booster box", types: ["draft-booster-box"] },
  { key: "set-box", q: "set booster box", types: ["set-booster-box"] },
  { key: "bundle", q: "bundle", types: ["bundle", "gift-bundle", "special-bundle", "bundle-case"] },
  { key: "commander", q: "commander deck", types: ["commander-deck", "commander-deck-set"] },
  { key: "secret-lair", q: "secret lair", types: ["secret-lair"] },
  { key: "prerelease", q: "prerelease pack", types: ["prerelease-pack"] },
  { key: "play-pack", q: "play booster pack", types: ["play-booster"] },
  { key: "collector-pack", q: "collector booster pack", types: ["collector-booster"] },
  { key: "scene", q: "scene box", types: ["scene-box"] },
  { key: "starter", q: "starter kit", types: ["starter"] },
];

/**
 * The US's extra searches (owner, 2026-11-10; DECISIONS.md): "commander deck" and "secret lair" ran into eBay's 10,000-deep limit in
 * the US (50 pages each, stopped on "depth", 2026-11-10) while the US sweep left its share unspent. Each is searched again in price
 * bands, so every band is its own 10,000 deep; a band that gains nothing stops after DRY_PAGES like any query. US only: elsewhere
 * those queries reach their end.
 */
export const US_DEEP_QUERIES: readonly SweepQuery[] = [
  { key: "commander-under-60", q: "commander deck", types: ["commander-deck", "commander-deck-set"], maxPrice: 60 },
  { key: "commander-60-150", q: "commander deck", types: ["commander-deck", "commander-deck-set"], minPrice: 60, maxPrice: 150 },
  { key: "commander-150-up", q: "commander deck", types: ["commander-deck", "commander-deck-set"], minPrice: 150 },
  { key: "secret-lair-under-50", q: "secret lair", types: ["secret-lair"], maxPrice: 50 },
  { key: "secret-lair-50-120", q: "secret lair", types: ["secret-lair"], minPrice: 50, maxPrice: 120 },
  { key: "secret-lair-120-up", q: "secret lair", types: ["secret-lair"], minPrice: 120 },
];

/** A marketplace's general sweep queries: SWEEP_QUERIES, and in the US the price-banded deep searches after them. */
export function sweepQueriesFor(marketplace: MarketplaceId): readonly SweepQuery[] {
  return marketplace === "EBAY_US" ? [...SWEEP_QUERIES, ...US_DEEP_QUERIES] : SWEEP_QUERIES;
}

// ─── Hot sets ──────────────────────────────────────────────────────────────────

/** The most of a marketplace's sweep share its hot pass may spend (in pages); the general queries get the rest. */
export const HOT_SHARE = 0.5;

/** What the hot pass searches a product type by ("MTG <set words> <phrase>"), and its query key's suffix. A case is its box's phrase + "case". */
export const HOT_TYPE_QUERY: Readonly<Record<TypeKey, { key: string; phrase: string }>> = {
  "play-booster-box": { key: "play-box", phrase: "play booster box" },
  "collector-booster-box": { key: "collector-box", phrase: "collector booster box" },
  "draft-booster-box": { key: "draft-box", phrase: "draft booster box" },
  "set-booster-box": { key: "set-box", phrase: "set booster box" },
  "jumpstart-booster-box": { key: "jumpstart-box", phrase: "jumpstart booster box" },
  bundle: { key: "bundle", phrase: "bundle" },
  "gift-bundle": { key: "gift-bundle", phrase: "gift bundle" },
  "special-bundle": { key: "bundle", phrase: "bundle" },
  "commander-deck": { key: "commander", phrase: "commander deck" },
  "commander-deck-set": { key: "commander", phrase: "commander decks" },
  "prerelease-pack": { key: "prerelease", phrase: "prerelease pack" },
  "draft-night": { key: "draft-night", phrase: "draft night" },
  "scene-box": { key: "scene", phrase: "scene box" },
  starter: { key: "starter", phrase: "starter kit" },
  "secret-lair": { key: "secret-lair", phrase: "secret lair" },
  "play-booster": { key: "play-pack", phrase: "play booster" },
  "collector-booster": { key: "collector-pack", phrase: "collector booster" },
  "draft-booster": { key: "draft-pack", phrase: "draft booster" },
  "set-booster": { key: "set-pack", phrase: "set booster" },
  "jumpstart-booster": { key: "jumpstart-pack", phrase: "jumpstart booster" },
  deck: { key: "deck", phrase: "deck" },
  collection: { key: "collection", phrase: "collection" },
  "play-booster-box-case": { key: "play-box-case", phrase: "play booster box case" },
  "collector-booster-box-case": { key: "collector-box-case", phrase: "collector booster box case" },
  "bundle-case": { key: "bundle-case", phrase: "bundle case" },
};

/** The words eBay is searched by for a hot set: popular.ts HOT_SET_QUERY's, else its sets.ts name with accents folded and "&" dropped; null for an unknown code. */
export function hotSetWords(code: string): string | null {
  const own = HOT_SET_QUERY[code];
  if (own) return own.toLowerCase();
  const set = SETS.find((s) => s.code === code);
  if (!set) return null;
  return set.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * The hot pass's searches: for each hot set in the owner's order (popular.ts HOT_SETS) that is OUT (released on or before `today`; the
 * importer refuses pre-sale listings, so an unreleased set would only burn pages), one query per product type the WHOLE catalogue (every
 * plan row, any market) has for that set, in PRODUCT_TYPES order; types searched by the same words share one query (a Bundle and a Gift
 * Bundle share none, but a Commander Deck and a Deck Set do), and its price floor is the lowest of their floors (sweepSpec).
 */
export function hotSweepQueries(rows: readonly PlanRow[], today: string, hot: readonly string[] = HOT_SETS): SweepQuery[] {
  const out = new Map<string, { key: string; q: string; types: TypeKey[] }>();
  for (const code of hot) {
    const set = SETS.find((s) => s.code === code);
    const words = hotSetWords(code);
    if (!set || !words || set.releaseDate > today) continue;
    const has = new Set<TypeKey>();
    for (const r of rows) {
      if (r.setCode !== code) continue;
      const t = typeOfLabel(r.typeLabel);
      if (t) has.add(t);
    }
    for (const t of PRODUCT_TYPES) {
      if (!has.has(t.key)) continue;
      const { key, phrase } = HOT_TYPE_QUERY[t.key];
      const q = `${words} ${phrase}`;
      const cur = out.get(q);
      if (cur) {
        if (!cur.types.includes(t.key)) cur.types.push(t.key);
      } else out.set(q, { key: `hot-${code}-${key}`, q, types: [t.key] });
    }
  }
  return [...out.values()];
}

// ─── The product index ─────────────────────────────────────────────────────────

export interface SweepProduct {
  productId: string;
  name: string;
  type: TypeKey;
  groupKey: string;
  /** set code, or "-" */
  set: string;
  /** Token signatures that identify it: its stored group key's, and its NAME re-read by today's classifier (the stored key may be older). */
  sigs: string[][];
}

export interface SweepIndex {
  marketplace: MarketplaceId;
  products: SweepProduct[];
  /** exact group key → product (set products, canonical UPCs, and every product's stored key) */
  byKey: Map<string, SweepProduct>;
  /** collections, tins, blisters, decks (and non-canonical UPCs) by type */
  byType: Map<TypeKey, SweepProduct[]>;
  /** per type: every word that identifies SOME product of that type, in any marketplace */
  vocab: Map<TypeKey, Set<string>>;
  /** type|signature → the set codes ("-" for none) products with that signature are sold under, catalogue-wide */
  sigSets: Map<string, Set<string>>;
}

/** Format words an older stored key may carry that today's classifier reads as the type itself. */
const DROPPABLE = new Set(["triple", "3pk", "3pack", "set", "base"]);

const typeOfLabel = (label: string): TypeKey | undefined => TYPE_BY_LABEL.get(label)?.key;
const marketplaceOfMarket = (market: string): MarketplaceId | undefined => MARKETPLACE_OF_REGION[market.toLowerCase() as Region];

function signatures(groupKey: string, name: string, type: TypeKey): { set: string; sigs: string[][] } | null {
  const own = groupParts(groupKey);
  if (!own) return null;
  const sigs: string[][] = [own.tokens];
  let set = own.set;
  // The stored key was made by the classifier of its day; the name re-read today gives the words a listing will be read into.
  // It may only DROP a format word ("Triple Blister" read as a plain blister): a re-read that loses a year ("Mewtwo EX Tin 2012")
  // or any other word would match a different product, so it is not used.
  const again = identify(name, { strict: false });
  if (isIdentity(again) && again.type === type) {
    const p = groupParts(again.groupKey);
    if (p && (p.set === set || p.set === "-" || set === "-")) {
      const dropped = own.tokens.filter((w) => !p.tokens.includes(w));
      const added = p.tokens.filter((w) => !own.tokens.includes(w));
      if (dropped.every((w) => DROPPABLE.has(w)) && added.length === 0) {
        if (set === "-") set = p.set;
        if (dropped.length) sigs.push(p.tokens);
      }
    }
  }
  return { set, sigs: sigs.filter((s) => s.length > 0) };
}

/** Every word that names some product of a type, across the WHOLE catalogue (every marketplace): what a listing's extra word may not be. */
export function sweepVocabulary(rows: readonly PlanRow[]): Map<TypeKey, Set<string>> {
  const vocab = new Map<TypeKey, Set<string>>();
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.productId)) continue;
    seen.add(r.productId);
    const type = typeOfLabel(r.typeLabel);
    if (!type || TYPE_BY_KEY.get(type)!.kind === "set") continue;
    const s = signatures(r.groupKey, r.name, type);
    if (!s) continue;
    const v = vocab.get(type) ?? new Set<string>();
    for (const sig of s.sigs) for (const w of sig) if (!EBAY_NOISE.has(w)) v.add(w);
    vocab.set(type, v);
  }
  return vocab;
}

const sigKey = (type: TypeKey, sig: readonly string[]) => `${type}|${[...sig].sort().join("-")}`;

/**
 * Every set code (or "-") each product signature is sold under, across the WHOLE catalogue: a listing that does not name a set may
 * take a product that does only when no other set (or no unnamed product) shares the signature ("Ultra Ball Tin" exists for
 * several sets: an unnamed listing is none of them in particular).
 */
export function sweepSignatureSets(rows: readonly PlanRow[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.productId)) continue;
    seen.add(r.productId);
    const type = typeOfLabel(r.typeLabel);
    if (!type || TYPE_BY_KEY.get(type)!.kind === "set") continue;
    const s = signatures(r.groupKey, r.name, type);
    if (!s) continue;
    for (const sig of s.sigs) {
      const k = sigKey(type, sig);
      const v = out.get(k) ?? new Set<string>();
      v.add(s.set);
      out.set(k, v);
    }
  }
  return out;
}

/** The products listed in a marketplace's regions (a ProductStat row in AU or NZ makes an EBAY_AU product). */
export function buildSweepIndex(rows: readonly PlanRow[], marketplace: MarketplaceId, vocab: Map<TypeKey, Set<string>>, sigSets: Map<string, Set<string>> = sweepSignatureSets(rows)): SweepIndex {
  const byKey = new Map<string, SweepProduct>();
  const byType = new Map<TypeKey, SweepProduct[]>();
  const products: SweepProduct[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (marketplaceOfMarket(r.market) !== marketplace || seen.has(r.productId)) continue;
    const type = typeOfLabel(r.typeLabel);
    if (!type) continue;
    seen.add(r.productId);
    const kind = TYPE_BY_KEY.get(type)!.kind;
    if (kind === "set" || r.groupKey.startsWith("upc|")) {
      const p: SweepProduct = { productId: r.productId, name: r.name, type, groupKey: r.groupKey, set: "-", sigs: [] };
      products.push(p);
      byKey.set(r.groupKey, p);
      continue;
    }
    const s = signatures(r.groupKey, r.name, type);
    if (!s || !s.sigs.length) continue; // a product with no identifying word cannot be told apart on eBay
    const p: SweepProduct = { productId: r.productId, name: r.name, type, groupKey: r.groupKey, set: s.set, sigs: s.sigs };
    products.push(p);
    byKey.set(r.groupKey, p);
    const list = byType.get(type) ?? [];
    list.push(p);
    byType.set(type, list);
  }
  return { marketplace, products, byKey, byType, vocab, sigSets };
}

// ─── Matching ──────────────────────────────────────────────────────────────────

// Words a listing may carry beyond its product's own without becoming another product: seller filler, promo-card finishes,
// shipping talk, abbreviations of the product line, and the words of set names (the set is already compared by its code).
// Never the words that tell products apart (KEEP_SHORT in sealed-title.ts) or a product word ("collector", "commander", "gift").
const FILLER = new Set(
  (
    "coin coins holo holos cosmos foil foils promo promos card cards express post posted postage delivery hand ships ship shipping " +
    "fast available fresh tracked mint condition perfect great excellent boxed packaging " +
    "brand authentic genuine official uk usa us au aus canada eu eur gb english eng tcg ccg sealed new"
  ).split(" "),
);
const NEVER_FILLER = new Set(["collector", "play", "draft", "set", "gift", "commander", "jumpstart", "prerelease", "case", "display", "pack", "packs", "box", "deck", "decks", "bundle"]);
const fold = (t: string) => normalizeTitle(t).toLowerCase();
const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Every specific set's name, longest first ("Prismatic Evolutions" before "Evolutions").
const SET_NAMES = SETS.filter((x) => !x.generic)
  .map((x) => fold(x.name))
  .sort((a, b) => b.length - a.length);
const SET_NAME_RE = new RegExp(`\\b(?:${SET_NAMES.map(escapeRe).join("|")})\\b`, "g");

/** The words of every set a title names in full ("Black Bolt White Flare" → black, bolt, white, flare): filler for THAT listing only. */
export function setWordsIn(title: string): Set<string> {
  const out = new Set<string>();
  for (const m of fold(title).matchAll(SET_NAME_RE)) for (const w of m[0].split(/[^a-z0-9]+/)) if (w && !NEVER_FILLER.has(w)) out.add(w);
  return out;
}

/** May a listing carry this word beyond its product's words? (`setWords`: the words of the sets this listing names.) */
export const isFiller = (w: string, setWords: ReadonlySet<string> = new Set()) => !NEVER_FILLER.has(w) && (EBAY_NOISE.has(w) || FILLER.has(w) || setWords.has(w));


// One card out of a drop is listed under the drop's name: "Chaos Warp Foil 2692 Secret Lair Cats of Chaos" at US$29.50, where the drop is
// US$67.99, was the cheapest price eBay had for it (43 of 3,061 titles, 22 December 2026). Its own name is what gives it away.
const SAYS_SEALED = /\b(?:sealed|unopened|new|nib|bnib|factory|ovp|versiegelt)\b/;
const ONE_CARD_TYPES = new Set<TypeKey>(["secret-lair", "collection"]);
const SELLER_TALK = new Set("1x edition ed trad today ready asap early inhand combined standard etc edh st 5c sony playstation xmen men hedgehog".split(" "));

/**
 * Is this listing one card of the product, not the product? It never says it is sealed or new, and of its words that are neither the
 * product's nor a seller's there are two, or one is a collector's number, or one opens the title ("Counterbalance FOIL The Eyes Have It").
 */
function isOneCard(title: string, words: readonly string[], product: SweepProduct, setWords: ReadonlySet<string>): boolean {
  if (!ONE_CARD_TYPES.has(product.type)) return false;
  const t = fold(title);
  if (SAYS_SEALED.test(t)) return false;
  const own = new Set(product.sigs.flat());
  const extra = words.filter((w) => !own.has(w) && !isFiller(w, setWords) && !SELLER_TALK.has(w));
  return extra.length > 1 || extra.some((w) => /^\d{3,4}$/.test(w) || (w.length > 3 && t.startsWith(w)));
}

export type MatchMiss = "rejected" | "no-product" | "ambiguous";

/** The product a listing title IS, in this marketplace's index, or why not. */
export function matchListing(title: string, index: SweepIndex): { product: SweepProduct } | { miss: MatchMiss } {
  if (refusedListing(title)) return { miss: "rejected" };
  const id = sealedIdentity(title, false);
  if (!id) return { miss: "rejected" };
  if (refusedForType(title, id.type)) return { miss: "rejected" };
  const exact = index.byKey.get(id.groupKey);
  if (exact) return { product: exact };
  const plain = plainBundleKey(title, id.groupKey); // "Aetherdrift Bundle - Fast Ship": the set's Bundle, not a special one
  const bundle = plain ? index.byKey.get(plain) : undefined;
  if (bundle) return { product: bundle };
  const kind = TYPE_BY_KEY.get(id.type)?.kind;
  if (kind === "set" || id.groupKey.startsWith("upc|")) return { miss: "no-product" };
  const parts = groupParts(id.groupKey);
  if (!parts) return { miss: "no-product" };
  const have = new Set(parts.tokens);
  const vocab = index.vocab.get(id.type) ?? new Set<string>();
  const setWords = setWordsIn(title);
  const years = title.match(/\b20[12]\d\b/g) ?? [];
  let best: SweepProduct | null = null;
  let bestScore = -1;
  let tie = false;
  for (const p of index.byType.get(id.type) ?? []) {
    // A listing that names a set is only that set's product. One that names none may take a product that has a set only when no other
    // set (and no unnamed product) shares the product's words.
    if (parts.set !== "-" && p.set !== parts.set) continue;
    // Nor one that says another year than the set's ("Welcome Deck Blue NEW 2024", "… SDCC 2026 Iron Man" on Marvel's Spider-Man's, of 2025).
    if (parts.set === "-" && p.set !== "-" && years.some((y) => y !== SET_BY_CODE.get(p.set)?.releaseDate.slice(0, 4))) continue;
    let score = -1;
    for (const sig of p.sigs) {
      if (!sig.every((w) => have.has(w))) continue;
      if (parts.set === "-" && p.set !== "-" && (index.sigSets.get(sigKey(id.type, sig))?.size ?? 1) > 1) continue;
      const own = new Set(sig);
      // Every other word of the listing must name nothing: a word that identifies another product of this type makes it that product.
      if ([...have].some((w) => !own.has(w) && vocab.has(w) && !isFiller(w, setWords))) continue;
      score = Math.max(score, sig.length);
    }
    if (score < 0) continue;
    if (score > bestScore) {
      best = p;
      bestScore = score;
      tie = false;
    } else if (score === bestScore && best && best.productId !== p.productId) tie = true;
  }
  if (!best) return { miss: "no-product" };
  if (tie) return { miss: "ambiguous" };
  if (isOneCard(title, parts.tokens, best, setWords)) return { miss: "no-product" };
  return { product: best };
}

/**
 * The stored product rows today's rules would not store again: eBay's condition is not new, or neither the sweep nor the product's own search
 * takes the title for that product. A row lives up to three days, so without this a rule written today left the wrong listing at the top of
 * its price table until that feed was next replaced. A row whose product has left the catalogue is the purge's.
 */
export function refusedToday(stored: readonly StoredItem[], rows: readonly PlanRow[]): StoredItem[] {
  const vocab = sweepVocabulary(rows);
  const sigSets = sweepSignatureSets(rows);
  const products = new Map(rows.map((r) => [r.productId, r]));
  const indexes = new Map<MarketplaceId, SweepIndex>();
  return stored.filter((s) => {
    const key = parseFeedKey(s.feed);
    const p = key?.kind === "item" && key.arg ? products.get(key.arg) : undefined;
    const type = p && typeOfLabel(p.typeLabel);
    if (!key || !p || !type) return false;
    if (notNewCondition(s.condition)) return true;
    let index = indexes.get(key.marketplace);
    if (!index) indexes.set(key.marketplace, (index = buildSweepIndex(rows, key.marketplace, vocab, sigSets)));
    const match = matchListing(s.title, index);
    if ("product" in match && match.product.productId === p.productId) return false;
    return refusedListing(s.title) || refusedForType(s.title, type) || !relevantToProduct(s.title, { groupKey: p.groupKey, type, setCode: p.setCode });
  });
}

// ─── The collector ─────────────────────────────────────────────────────────────

export interface SweepStats {
  pages: number;
  listings: number;
  valid: number;
  matched: number;
  /** why the valid ones did not match */
  miss: Record<MatchMiss | "floor" | "condition", number>;
}

export const emptyStats = (): SweepStats => ({ pages: 0, listings: 0, valid: 0, matched: 0, miss: { rejected: 0, "no-product": 0, ambiguous: 0, floor: 0, condition: 0 } });

export class SweepCollector {
  readonly stats = emptyStats();
  private readonly got = new Map<string, Map<string, FeedItem>>();
  constructor(
    readonly index: SweepIndex,
    private readonly now: number,
    /** diagnostics only (the probe): called for every valid listing with what happened to it */
    private readonly onListing?: (title: string, outcome: { product: SweepProduct } | { miss: MatchMiss | "floor" | "condition" }) => void,
  ) {}

  /** One page of raw itemSummaries. Returns how many listings it GAINED (accepted for a product that had fewer than GAIN_TARGET). */
  addPage(raw: readonly unknown[]): number {
    const mp = this.index.marketplace;
    this.stats.pages++;
    let gain = 0;
    for (const r of raw) {
      this.stats.listings++;
      const it = baseItem(r, mp, this.now, "item");
      if (!it) continue;
      this.stats.valid++;
      const m = matchListing(it.title, this.index);
      if ("miss" in m) {
        this.stats.miss[m.miss]++;
        this.onListing?.(it.title, m);
        continue;
      }
      if (notNewCondition(it.condition)) {
        this.stats.miss.condition++;
        this.onListing?.(it.title, { miss: "condition" });
        continue;
      }
      if (Number(it.price.value) < typeFloor(m.product.type, mp)) {
        this.stats.miss.floor++;
        this.onListing?.(it.title, { miss: "floor" });
        continue;
      }
      this.onListing?.(it.title, m);
      const mine = this.got.get(m.product.productId) ?? new Map<string, FeedItem>();
      if (mine.has(it.id)) continue;
      if (mine.size < GAIN_TARGET) gain++;
      mine.set(it.id, it);
      this.got.set(m.product.productId, mine);
      this.stats.matched++;
    }
    return gain;
  }

  /** Each product's feed: its listings, de-duplicated by id and photo, LOWEST PRICE FIRST, at most SWEEP_KEEP. */
  feeds(): Map<string, FeedItem[]> {
    const out = new Map<string, FeedItem[]>();
    for (const [productId, items] of this.got) out.set(productId, lowestPriceFirst([...items.values()], SWEEP_KEEP));
    return out;
  }
}

// ─── Paging ────────────────────────────────────────────────────────────────────

/** A query's search spec at an offset, for one marketplace: "MTG <q>", 200 a page, the lowest price floor of its types. */
export function sweepSpec(q: SweepQuery, marketplace: MarketplaceId, offset: number): SearchSpec {
  const floor = Math.min(...q.types.map((t) => typeFloor(t, marketplace)));
  const minPrice = q.minPrice != null ? Math.max(floor, q.minPrice) : floor;
  return { q: `MTG ${q.q}`, marketplace, limit: SWEEP_PAGE, minPrice, ...(q.maxPrice != null ? { maxPrice: q.maxPrice } : {}), ref: feedReference(marketplace, "item"), offset };
}

export interface QueryProgress {
  key: string;
  pages: number;
  total: number | null;
  gained: number;
  stopped: "end" | "dry" | "depth" | "budget" | "error" | null;
}

export type FetchPage = (spec: SearchSpec) => Promise<{ items: unknown[]; total: number | null }>;

/**
 * Page every query of a marketplace, round-robin (page 1 of each, then page 2 of each that is still gaining…), until the
 * marketplace's budget is spent or every query has run dry, reached the end of its results or eBay's 10,000-deep limit.
 * Each query is paged in order (its next page needs the last one's answer); up to `concurrency` queries are in flight at once.
 * `fetchPage` makes the (reserved) call; an exception it throws ends that query ("error") and, when `isFatal` says so (or there is
 * no `isFatal`), the sweep; `shouldStop()` true (the run is over: a 429, the cap, the breaker) ends every query before its next page.
 */
export async function sweepMarketplace(
  collector: SweepCollector,
  budget: number,
  fetchPage: FetchPage,
  opts: { concurrency: number; queries?: readonly SweepQuery[]; shouldStop?: () => boolean; isFatal?: (e: unknown) => boolean },
): Promise<QueryProgress[]> {
  const mp = collector.index.marketplace;
  const queries = opts.queries ?? sweepQueriesFor(mp);
  const progress: QueryProgress[] = queries.map((q) => ({ key: q.key, pages: 0, total: null, gained: 0, stopped: null }));
  let left = Math.max(0, Math.floor(budget));
  const dry = queries.map(() => 0);
  // Round-robin by "fewest pages so far": the next free query with the fewest pages goes next.
  const busy = new Set<number>();
  let fatal = false; // set by the first fatal error: the other workers take no further page
  const pickNext = (): number | null => {
    let best: number | null = null;
    for (let i = 0; i < queries.length; i++) {
      if (busy.has(i) || progress[i].stopped) continue;
      if (best == null || progress[i].pages < progress[best].pages) best = i;
    }
    return best;
  };
  async function worker(): Promise<void> {
    for (;;) {
      if (fatal || opts.shouldStop?.()) return;
      const i = pickNext();
      if (i == null) return;
      const p = progress[i];
      if (left <= 0) {
        p.stopped = "budget";
        continue;
      }
      const offset = p.pages * SWEEP_PAGE;
      if (offset + SWEEP_PAGE > MAX_SEARCH_DEPTH) {
        p.stopped = "depth";
        continue;
      }
      left--;
      busy.add(i);
      let page: { items: unknown[]; total: number | null };
      try {
        page = await fetchPage(sweepSpec(queries[i], mp, offset));
      } catch (e) {
        busy.delete(i);
        p.stopped = "error"; // this query ends; a fatal error (the run is over) ends them all
        if (!opts.isFatal || opts.isFatal(e)) {
          fatal = true;
          throw e;
        }
        continue;
      }
      busy.delete(i);
      p.pages++;
      if (page.total != null) p.total = page.total;
      const gain = collector.addPage(page.items);
      p.gained += gain;
      dry[i] = gain > 0 ? 0 : dry[i] + 1;
      const end = page.items.length < SWEEP_PAGE || (p.total != null && (p.pages * SWEEP_PAGE >= p.total));
      if (end) p.stopped = "end";
      else if (p.pages >= SWEEP_MIN_PAGES && dry[i] >= DRY_PAGES) p.stopped = "dry";
    }
  }
  const n = Math.max(1, Math.min(opts.concurrency, queries.length));
  const results = await Promise.allSettled(Array.from({ length: n }, () => worker()));
  const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
  if (failed) throw failed.reason;
  for (const p of progress) if (!p.stopped) p.stopped = left <= 0 ? "budget" : "end";
  return progress;
}

/**
 * One marketplace's sweep, hot sets first: the HOT PASS (`hot`, from hotSweepQueries) pages with at most HOT_SHARE of `budget`, then
 * the general queries (SWEEP_QUERIES unless `queries`) page with the rest, both into the same collector. `spent()` (the importer's
 * count of the calls made, retries included) sizes the general pass from what the hot pass really cost; without it, the pages it
 * fetched. A fatal error in either pass is thrown as sweepMarketplace throws it; once `shouldStop()` says the run is over the general
 * pass does not start.
 */
export async function sweepWithHot(
  collector: SweepCollector,
  budget: number,
  fetchPage: FetchPage,
  opts: { concurrency: number; hot: readonly SweepQuery[]; queries?: readonly SweepQuery[]; shouldStop?: () => boolean; isFatal?: (e: unknown) => boolean; spent?: () => number },
): Promise<{ hot: QueryProgress[]; general: QueryProgress[] }> {
  const { hot: hotQueries, queries, spent, ...common } = opts;
  const total = Math.max(0, Math.floor(budget));
  let fetched = 0;
  const counted: FetchPage = (spec) => {
    fetched++;
    return fetchPage(spec);
  };
  const start = spent?.() ?? 0;
  const hotBudget = Math.floor(total * HOT_SHARE);
  const hot = hotQueries.length && hotBudget > 0 ? await sweepMarketplace(collector, hotBudget, counted, { ...common, queries: hotQueries }) : [];
  if (common.shouldStop?.()) return { hot, general: [] };
  const used = spent ? spent() - start : fetched;
  const general = await sweepMarketplace(collector, Math.max(0, total - used), counted, { ...common, queries: queries ?? sweepQueriesFor(collector.index.marketplace) });
  return { hot, general };
}

/**
 * The catalogue sweep's split of its calls between marketplaces (owner, 2026-11-10: "use the recommendation"; DECISIONS.md). Measured
 * 30 days to 11 Nov: the US had 74% of visitors and every eBay dollar (A$100.40) on 45% of the sweep's calls, and the 255 one-by-one
 * hot-set searches found 18 listings. So the US sweep takes those calls and some of Germany's and the UK's: of a full sweep, US about
 * 800, CA 127, AU 126, UK 100, EU 70. The US is still swept first (MARKETPLACE_ORDER).
 */
export const SWEEP_SHARE: Record<MarketplaceId, number> = { EBAY_US: 800, EBAY_GB: 100, EBAY_DE: 70, EBAY_AU: 126, EBAY_CA: 127 };

/**
 * How a sweep budget is shared between marketplaces: by SWEEP_SHARE (fixed, not by product count since 2026-11-10), with a floor so a
 * small one still gets a few pages. The importer asks again before each marketplace with what is left, so what one leaves unspent rolls
 * forward in MARKETPLACE_ORDER, split by the same shares.
 */
export function marketplaceShares(indexes: readonly SweepIndex[], budget: number, minShare = 0.05): Map<MarketplaceId, number> {
  const w = (x: SweepIndex) => (x.products.length > 0 ? SWEEP_SHARE[x.marketplace] : 0);
  const total = indexes.reduce((a, x) => a + w(x), 0);
  const out = new Map<MarketplaceId, number>();
  if (!total || budget <= 0) {
    for (const x of indexes) out.set(x.marketplace, 0);
    return out;
  }
  const raw = indexes.map((x) => Math.max(minShare, w(x) / total));
  const sum = raw.reduce((a, b) => a + b, 0);
  indexes.forEach((x, i) => out.set(x.marketplace, Math.floor((budget * raw[i]) / sum)));
  return out;
}
