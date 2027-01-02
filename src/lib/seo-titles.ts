import { SET_BY_CODE, type MtgSet } from "./sets";
// The <title>s and meta descriptions of the price pages, as search results show them. Every page's generateMetadata builds its
// words here, so one rule holds site-wide (tests/seo-titles.test.ts):
//   • A rendered title (with the layout's " | MTG Compare" when it fits) is at most 60 characters, a product's at most 70 (so its set is
//     named, never written as its code); a description at most 160.
//   • A title leads with the query people type ("MTG Play Booster Box prices in the US", "MTG Bloomburrow Collector Booster Box
//     price", "Where to buy Magic sealed product in Australia"), then the live extras (the from-price) while they fit.
//   • It is written as candidates, most specific first: the first that fits goes out (fitFirst). Long names and long region names
//     lose the extras, never the words people search.
//   • Every number is the caller's, from the data the page loaded: nothing here invents a price, a count or a date.
// Pure: no database and no React.
import { money, plural } from "./format";
import type { RegionInfo } from "./regions";
import { withMtg } from "./seo";
import { SITE_NAME } from "./site";

/** How people name a region after "mtg" in a search ("mtg nz", "mtg uk", "mtg australia"). */
const SEARCH_PLACE: Partial<Record<string, string>> = { NZ: "NZ", UK: "UK", AU: "Australia", CA: "Canada", EU: "Europe", SG: "Singapore" };

export const SEO_TITLE_SUFFIX = ` | ${SITE_NAME}`;
export const SEO_TITLE_MAX = 60;
/**
 * A product's title may run to 70, like DexCompare's. A results page may cut its last word or two ("price, US"); a set code in place of
 * the set's name ("MTG LTR Collector Booster Box price, US") left out the words people search, "Lord of the Rings".
 */
export const PRODUCT_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;

export type SeoTitle = string | { absolute: string };

/** The template's suffix when the whole fits in 60, else the words alone as title.absolute. */
export function seoTitle(text: string): SeoTitle {
  return text.length + SEO_TITLE_SUFFIX.length <= SEO_TITLE_MAX ? text : { absolute: text };
}

/** What a results page shows for a title. */
export function shownTitle(t: SeoTitle): string {
  return typeof t === "string" ? `${t}${SEO_TITLE_SUFFIX}` : t.absolute;
}

/** The words of a title, without the suffix (og:title, twitter:title). */
export function seoTitleText(t: SeoTitle): string {
  return typeof t === "string" ? t : t.absolute;
}

/** The first candidate that fits in 60 characters (the last one when none does), with the suffix when that still fits. */
export function fitFirst(...candidates: string[]): SeoTitle {
  return seoTitle(candidates.find((c) => c.length <= SEO_TITLE_MAX) ?? candidates[candidates.length - 1]);
}

/** The first description that fits in 160 characters, else the last candidate cut at a word. */
export function fitDescription(...candidates: string[]): string {
  const fit = candidates.find((c) => c.length <= SEO_DESCRIPTION_MAX);
  if (fit) return fit;
  const last = candidates[candidates.length - 1];
  const cut = last.slice(0, SEO_DESCRIPTION_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,:;–—-]+$/, "")}…`;
}

/**
 * A product name short enough for a title: store noise taken out ("Secret Lair Drop Secret Lair x …" → "Secret Lair x …", "English",
 * a trailing "Edition", a repeated "Magic: The Gathering" / "MTG"), then cut at a word to `max` characters with "MTG " in front.
 * It only ever removes words.
 */
export function shortName(name: string, max: number): string {
  if (withMtg(name).length <= max) return name;
  let n = name
    .replace(/\bSecret Lair Drop(?: Series)?\s+(?=Secret Lair\b)/i, "")
    .replace(/\s*\b(?:English|EN)\b/g, "")
    .replace(/\s*-?\s*\b(?:Magic:? The Gathering|MTG)\b\s*(?=$|-)/gi, "")
    .replace(/\s+Edition\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const room = max - (withMtg(n) === n ? 0 : 4);
  if (n.length <= room) return n;
  const cut = n.slice(0, room + 1);
  const at = cut.lastIndexOf(" ");
  n = (at > 20 ? cut.slice(0, at) : cut.slice(0, room)).replace(/[\s,:;–—&-]+$/, "");
  return n;
}

/**
 * What players call a set whose whole name is too long for some titles: words of its own name. No other set's name holds them, but for
 * "Strixhaven": the titles of "Secrets of Strixhaven" always write that set's name out.
 */
const SPOKEN_NAME: Readonly<Record<string, string>> = {
  tmt: "Ninja Turtles", tla: "Avatar", spm: "Spider-Man", tdm: "Dragonstorm", dsk: "Duskmourn", otj: "Thunder Junction", mkm: "Karlov Manor",
  lci: "Lost Caverns of Ixalan", ltr: "Lord of the Rings", mat: "The Aftermath", one: "All Will Be One", bro: "Brothers' War", "40k": "Warhammer 40K",
  clb: "Baldur's Gate", snc: "New Capenna", neo: "Neon Dynasty", vow: "Crimson Vow", mid: "Midnight Hunt", afr: "Forgotten Realms",
  stx: "Strixhaven", iko: "Ikoria",
};
/** A set found by the import brings its own ("Nauctis" for "Nauctis: The Sunken Realm", lib/set-discovery.ts). */
const spokenName = (set: MtgSet) => SPOKEN_NAME[set.code] ?? set.shortNames?.[0] ?? set.name;

const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fold = (t: string) => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
/** Every way a product's name says its set. */
const setSources = (set: MtgSet) => [escapeRe(set.name), ...(set.aliases ?? []), ...(set.shortNames ?? []).map(escapeRe)];

/** The name with its set's name (the longest of the ways it is said there) written as `as`; null when the name does not carry it. */
export function withSetAs(name: string, set: MtgSet, as: string): string | null {
  const plain = fold(name);
  const said = setSources(set).map((src) => new RegExp(`\\b${src}\\b`, "i").exec(plain)).filter((m) => m !== null);
  if (!said.length) return null;
  const m = said.reduce((a, b) => (b[0].length > a[0].length ? b : a));
  const before = plain.slice(0, m.index).replace(/^[\s:–—-]+/, "");
  const after = plain.slice(m.index + m[0].length).replace(/^\s*[:–—-]\s+/, " ").replace(/\s+:/g, ":");
  return `${before}${as}${after}`.replace(/\s{2,}/g, " ").trim();
}

/**
 * shortName, but a name that ends in its product type keeps the type and is cut in the part before it: "Commander Legends: Battle
 * for Baldur's Gate Collector Booster Box" → "Commander Legends: Battle for… Collector Booster Box", never "…Baldur's Gate".
 */
export function keepTypeName(name: string, max: number, productType?: string): string {
  const n = shortName(name, max);
  if (!productType || !name.toLowerCase().endsWith(productType.toLowerCase()) || n.toLowerCase().endsWith(productType.toLowerCase())) return n;
  const head = name.slice(0, name.length - productType.length).replace(/[\s,:;–—-]+$/, "");
  const room = max - productType.length - 2 - (withMtg(name) === name ? 0 : 4); // "… " and "MTG "
  if (room < 8) return n;
  const cut = head.slice(0, room + 1);
  const at = cut.lastIndexOf(" ");
  const kept = (at > 8 ? cut.slice(0, at) : cut.slice(0, room)).replace(/[\s,:;–—&-]+$/, "");
  return `${kept}… ${productType}`;
}

type R = Pick<RegionInfo, "inName" | "adjective" | "market" | "currency">;
const fromText = (cents: number | null, market: string) => (cents != null ? money(cents, market) : null);

// ─── Region pages ──────────────────────────────────────────────────────────────

export const seoCopy = {
  /** /<region>: "MTG booster box prices in Australia: 60 stores compared". */
  // Outside the US the region's short name leads (Search Console 2026-11-01: "mtg nz" and "magic the gathering nz" reach
  // /nz at positions 36-57 under "MTG booster box prices in New Zealand").
  homeTitle: (r: R, stores: number) =>
    fitFirst(
      ...(SEARCH_PLACE[r.market]
        ? [`MTG ${SEARCH_PLACE[r.market]}: Magic booster box & sealed prices, ${stores} stores`, `MTG ${SEARCH_PLACE[r.market]}: Magic sealed prices at ${stores} stores`]
        : []),
      // Not "MTG booster box prices": that is the booster box guide's title (/<region>/guides/mtg-booster-box-prices), and the two
      // split the query (Search Console 2026-10-31: "mtg booster box" at position 32). The home is the sealed price comparison.
      `MTG sealed prices in ${r.inName}: ${stores} stores compared`, `Magic sealed prices in ${r.inName}: ${stores} stores`, `Magic sealed prices in ${r.inName}`),
  homeDescription: (r: R, stores: number, inStock: number) =>
    fitDescription(
      `Compare Magic booster boxes, Collector Boosters, bundles and Commander decks across ${plural(stores, `${r.adjective} store`)}${r.market === "US" ? " and TCGplayer" : ""}: ${inStock.toLocaleString("en")} in stock today, in ${r.currency}.`,
      `Compare Magic booster boxes, bundles and Commander decks across ${plural(stores, `${r.adjective} store`)}: ${inStock.toLocaleString("en")} in stock today.`,
    ),

  dealsTitle: (r: R) => fitFirst(`MTG booster box & bundle deals in ${r.inName}`, `MTG sealed deals in ${r.inName}`),

  /** /<region>/compare-magic-sealed-prices: "card prices" already means singles (/card-prices), so the sealed page says so. */
  compareTitle: (r: R) => fitFirst(`Compare Magic sealed prices in ${r.inName}`),
  compareDescription: (r: R, stores: number, inStock: number) =>
    fitDescription(
      `Compare Magic sealed prices across ${plural(stores, `${r.adjective} store`)}${r.market === "US" ? " and TCGplayer" : ""}: ${inStock.toLocaleString("en")} in stock today, cheapest first, in ${r.currency}.`,
    ),
  dealsDescription: (r: R, deals: number, bestPct: number | null) =>
    deals > 0
      ? fitDescription(
          `${plural(deals, "Magic sealed product")} priced at least 10% under the median of 3+ ${r.adjective} stores today${bestPct ? `, up to ${bestPct}% under` : ""}. Booster boxes, Collector boxes, bundles and more, in ${r.currency}.`,
          `${plural(deals, "Magic sealed product")} priced at least 10% under the median of 3+ ${r.adjective} stores today${bestPct ? `, up to ${bestPct}% under` : ""}. Booster boxes, bundles and more.`,
          `${plural(deals, "Magic sealed product")} priced at least 10% under the median of 3+ ${r.adjective} stores today.`,
        )
      : fitDescription(`The cheapest Magic booster packs per pack in ${r.inName} today, and any sealed product priced 10% under the median of 3+ ${r.adjective} stores.`),

  // "cheapest mtg booster box" is the page's rising query (pos 9-11, Dec 2026) and the page ranks booster boxes too: name them.
  packsTitle: (r: R) =>
    fitFirst(
      `Cheapest MTG booster boxes and packs in ${r.inName} today`,
      `Cheapest MTG booster boxes and packs in ${r.inName}`,
      `Cheapest MTG booster packs in ${r.inName}`,
    ),
  packsDescription: (r: R, best: { name: string; perPack: number } | null) =>
    best
      ? fitDescription(
          `MTG booster boxes, bundles and packs in ${r.inName}, ranked by price per pack today. Cheapest right now: ${best.name} at ${money(best.perPack, r.market)} a pack.`,
          `MTG booster boxes, bundles and packs ranked by price per pack in ${r.inName} today. Cheapest: ${best.name}, ${money(best.perPack, r.market)} a pack.`,
          `MTG sealed ranked by price per pack in ${r.inName} today. Cheapest: ${shortName(best.name, 60)}, ${money(best.perPack, r.market)} a pack.`,
        )
      : `MTG booster boxes, bundles and packs in ${r.inName}, ranked by price per pack today.`,

  digestTitle: (r: R) => fitFirst(`This week in Magic sealed: ${r.inName}`),

  // The stock pages (lib/stock.ts). Counts are the caller's, from the page's own data.
  backTitle: (r: R) => fitFirst(`MTG sealed back in stock in ${r.inName}`, `MTG back in stock: ${r.inName}`),
  backDescription: (r: R, n: number) =>
    fitDescription(
      n > 0
        ? `${plural(n, "Magic sealed product")} that ${r.adjective} stores had none of in one daily check and have in stock again in the next: booster boxes, bundles, Commander decks.`
        : `Magic sealed product that ${r.adjective} stores had none of in one daily check and have in stock again in the next, from MTG Compare's daily snapshots.`,
    ),
  marketTitle: (r: R) => fitFirst(`MTG sealed market in ${r.inName}: prices this week`, `MTG sealed prices this week: ${r.inName}`),
  marketDescription: (r: R) =>
    fitDescription(
      `How many Magic sealed products cost less or more than a week ago at ${r.adjective} stores, each current set's prices, and what is in stock again.`,
      `Magic sealed prices at ${r.adjective} stores this week, set by set, with what is in stock again.`,
    ),
  movesTitle: (r: R) => fitFirst(`MTG booster box price moves this week in ${r.inName}`, `MTG price moves this week: ${r.inName}`),
  movesDescription: (r: R) =>
    fitDescription(
      `The week's biggest changes in the cheapest in-stock price of popular sets' booster boxes, bundles and Commander decks across ${r.adjective} stores, up and down, in ${r.currency}.`,
      `The week's biggest changes in the cheapest in-stock price of popular Magic sets' sealed product in ${r.inName}.`,
    ),
  oopTitle: (r: R) => fitFirst(`Older MTG sets still in stock in ${r.inName}`, `Older MTG sets in stock: ${r.inName}`),
  oopDescription: (r: R, sets: number, stores: number) =>
    fitDescription(
      `Booster boxes, bundles and Commander decks from ${plural(sets, "older Magic set")} that ${r.adjective} stores still have in stock today, by how many stores carry them.`,
      `Older Magic sets' booster boxes and Commander decks ${r.adjective} stores still stock today (${plural(stores, "store listing")}).`,
    ),

  guidesTitle: (r: R) => fitFirst(`MTG booster box price guides in ${r.inName}`, `MTG booster box price guides`),
  guidesDescription: (r: R) =>
    fitDescription(
      `Guides to MTG booster box, Collector Booster box, Bundle and Commander deck prices in ${r.inName}, with today’s prices from the stores we compare.`,
      `Guides to MTG booster box, Collector Booster box, Bundle and Commander deck prices in ${r.inName}, with today’s prices.`,
    ),

  storesTitle: (r: R, n: number) => fitFirst(`Where to buy Magic sealed product in ${r.inName}: ${n} stores`, `Where to buy Magic sealed in ${r.inName}: ${n} stores`, `Where to buy Magic sealed in ${r.inName}`),
  storesDescription: (r: R, n: number) =>
    fitDescription(
      `${n} ${r.adjective} stores that sell Magic: The Gathering sealed online, compared: who has the most in stock today, when we last read each, prices in ${r.currency}.`,
      `${n} ${r.adjective} stores that sell Magic: The Gathering sealed online, compared: who has the most in stock today and when we last read each.`,
    ),

  setsIndexTitle: (r: R) => fitFirst(`Every MTG set in order: release dates & prices in ${r.inName}`, `Every MTG set in order: release dates & prices`),
  releasesTitle: (r: R, year: number | string) => fitFirst(`MTG release dates ${year}: new sets & pre-orders in ${r.inName}`, `MTG release dates ${year}: upcoming sets & pre-orders`),

  // ─── Hubs ──────────────────────────────────────────────────────────────────

  /** /<region>/type/<type>: "MTG Play Booster Box prices in the US: from $98.95". */
  typeTitle: (t: { label: string }, r: R, open: number, fromCents: number | null) => {
    const base = `${withMtg(t.label)} prices in ${r.inName}`;
    const from = open > 0 ? fromText(fromCents, r.market) : null;
    return fitFirst(...(from ? [`${base}: from ${from}`] : []), base, `${t.label} prices in ${r.inName}`);
  },
  typeDescription: (t: { plural: string }, r: R, c: { open: number; total: number }, fromCents: number | null) => {
    const name = withMtg(t.plural);
    const where = `${r.adjective} stores${r.market === "US" ? " and TCGplayer" : ""}`;
    const now = c.open > 0 && fromCents != null ? `${c.open} in stock today from ${money(fromCents, r.market)}, cheapest first` : "none in stock today";
    return fitDescription(
      `${name} compared across ${where}: ${now}, with ${plural(c.total, "product")} listed in ${r.inName}. Prices in ${r.currency}.`,
      `${name} compared across ${where}: ${now}, with ${plural(c.total, "product")} listed in ${r.inName}.`,
      `${name} across ${where}: ${now}, ${plural(c.total, "product")} listed in ${r.inName}.`,
    );
  },

  /**
   * /<region>/sets/<set>. Upcoming: the pre-order wording and the date. Sold without a booster box: never "booster box". Otherwise
   * "MTG Bloomburrow booster box & sealed prices in the US", shortening as the set's name and the region's grow.
   */
  setTitle: (set: { name: string; releaseDate: string }, r: R, o: { preorder: boolean; withoutBox: boolean; date: string }) => {
    const name = withMtg(set.name);
    if (o.preorder) {
      return fitFirst(
        ...(o.withoutBox ? [] : [`${name} booster box pre-orders in ${r.inName}: out ${o.date}`]),
        `${name} pre-orders in ${r.inName}: out ${o.date}`,
        `${name} pre-orders in ${r.inName}`,
        `${set.name} pre-orders in ${r.inName}`,
        `${set.name} pre-orders`,
      );
    }
    if (o.withoutBox) return fitFirst(`${name} sealed prices in ${r.inName}`, `${set.name} sealed prices in ${r.inName}`, `${set.name} prices in ${r.inName}`, `${set.name} sealed prices`, `${set.name} prices`);
    return fitFirst(
      `${name} booster box & sealed prices in ${r.inName}`,
      `${name} booster box prices in ${r.inName}`,
      `${name} sealed prices in ${r.inName}`,
      `${set.name} sealed prices in ${r.inName}`,
      `${set.name} prices in ${r.inName}`,
      // A long set name ("The Lord of the Rings: Tales of Middle Earth") keeps the Magic keyword and the region without "The".
      `${withMtg(set.name.replace(/^The /, ""))} prices in ${r.market}`,
      `${set.name} sealed prices`,
    );
  },

  // ─── Products ──────────────────────────────────────────────────────────────

  /**
   * /<region>/p/<slug>: "MTG Bloomburrow Collector Booster Box price in the US: from $245". `siblings` are the products the region
   * lists in the same set, `catalogue` every product of the set (titleSiblings): when this product's short title is a sibling's too,
   * the words that tell it apart from the set's other products are kept instead (distinctTitle, 2026-11-14).
   */
  productTitle: (o: ProductTitleInput, siblings: readonly TitleSibling[] = [], catalogue: readonly TitleSibling[] = siblings): SeoTitle => {
    const base = baseProductTitle(o);
    if (!siblings.length) return base;
    const plain = (x: TitleSibling) => shownTitle(baseProductTitle({ ...o, name: x.name, productType: x.productType, setCode: x.setCode, cheapestCents: null }));
    const mine = plain(o);
    const others = siblings.filter((x) => x.name !== o.name);
    const rivals = others.filter((x) => plain(x) === mine);
    if (!rivals.length) return base;
    return distinctTitle(o, catalogue.filter((x) => x.name !== o.name), new Set(others.map(plain))) ?? base;
  },
  /** The product description, cut to 160: the page's own sentence (product-copy.ts productDescription) with a short name when needed. */
  productDescription: (full: string, short: () => string) => fitDescription(full, short()),

  /** /<region>/stores/<store>: "Balance Martial Arts and Gaming: Magic sealed prices". */
  storeTitle: (storeName: string, page: number) => {
    const p = page > 1 ? ` (page ${page})` : "";
    return fitFirst(`${storeName}: Magic sealed prices & stock${p}`, `${storeName}: Magic sealed prices${p}`, `${storeName} Magic sealed${p}`, `${shortName(storeName, 40)} Magic sealed${p}`);
  },
};

export interface ProductTitleInput { name: string; market: string; inName: string; cheapestCents: number | null; productType?: string; setCode?: string | null }
export interface TitleSibling { name: string; productType?: string; setCode?: string | null }

/** Words that say what kind of product or print it is, never which one: a title may not be cut down to these alone. */
const KIND_WORDS = /^(?:play|draft|set|collector'?s?|jumpstart|booster|boosters|box|case|pack|bundle|commander|deck|decks|scene|prerelease|premium|gift|edition|foil|non-foil|normal|regular|english|[-:–—])$/i;

/**
 * A product's own name, what follows the last dash or colon that has more than kind words after it: "Creative Energy (Collector's
 * Edition)" in "Modern Horizons 3 Commander Deck - Creative Energy (Collector's Edition)". `kind` is what stands before it, after the
 * set's name ("Commander Deck"); a print named there ("Collector's Edition Commander Deck - Scions & Spellcraft") goes with the name.
 */
function ownName(said: string, setName: string): { own: string; kind: string } | null {
  const breaks = [...said.matchAll(/\s[-–—]\s+|:\s+/g)].reverse();
  for (const b of breaks) {
    const own = said.slice(b.index + b[0].length).trim();
    if (own.split(/\s+/).filter((w) => !KIND_WORDS.test(w.replace(/[()[\]]/g, ""))).length < 2) continue;
    const kind = said.slice(0, b.index).replace(setName, "").trim();
    const print = /\b(?:Collector's|Premium|Game) Edition\b/i.exec(kind);
    return { own: print ? `${own} (${print[0]})` : own, kind };
  }
  return null;
}

/** The same words made shorter, a step at a time: without "Edition", without the dash, "Commander Deck" as "Deck". */
function shorterWords(words: string): string[] {
  const plain = words.replace(/\s+Edition\b/gi, "");
  const deck = plain.replace(/\bCommander Deck\b/gi, "Deck");
  const noDash = (t: string) => t.replace(/\s+[-–—]\s+/g, " ");
  return [words, plain, noDash(plain), deck, noDash(deck)];
}

/** A kind word said twice in a row is said once: "Jumpstart Jumpstart Booster Box" (the set's name, then the product's type). */
const saidOnce = (name: string) => name.replace(/\b(\w+)\s+\1\b/gi, (twice, word: string) => (KIND_WORDS.test(word) ? word : twice));

function baseProductTitle(input: ProductTitleInput): SeoTitle {
  const o = { ...input, name: saidOnce(input.name) };
  // Every title names its region and keeps the product's TYPE (2026-10-26 audit: long names were cut from the end, so a
  // Collector Booster Box and a Collector Booster Pack of the same set shared "MTG Commander Legends: … price", and the same
  // product had one title in all seven regions). The region falls back to its code ("AU", "UK") when the name is long.
  const from = fromText(o.cheapestCents, o.market);
  const tail = ` price, ${o.market}`;
  /** These words as a title: with the region's name and the from-price while 60 characters hold them, with its code up to `max`. */
  const titled = (words: string, max = PRODUCT_TITLE_MAX): SeoTitle | null => {
    const spelled = [...(from ? [`${words} price in ${o.inName}: from ${from}`] : []), `${words} price in ${o.inName}`].find((t) => t.length <= SEO_TITLE_MAX);
    if (spelled) return seoTitle(spelled);
    return `${words}${tail}`.length <= max ? seoTitle(`${words}${tail}`) : null;
  };
  const lair = o.productType === "Secret Lair Drop";
  // Nothing is cut or left out while 70 characters hold the whole name (a Secret Lair's says "Drop" and "Edition" too: 60, then below).
  const whole = titled(withMtg(o.name), lair ? SEO_TITLE_MAX : PRODUCT_TITLE_MAX);
  if (whole) return whole;
  // A Secret Lair drop: its own words in the middle of store noise ("Avatar … Secret Lair A Lot to Learn Rainbow Foil Edition"):
  // "Secret Lair <its words> Foil|Non-Foil", the edition kept as one word.
  if (lair) {
    const finish = /\bnon[\s-]*foil\b|\bregular\b/i.test(o.name) ? " Non-Foil" : /\bfoil\b/i.test(o.name) ? " Foil" : "";
    // "<brand> Secret Lair <drop>": the drop's own words first, the brand after (cut first when long).
    const at = o.name.search(/\bsecret\s*lair\b/i);
    const pre = at > 0 ? o.name.slice(0, at).replace(/[\s,:;–—-]+$/, "").replace(/^magic$/i, "") : "";
    const post = at > 0 ? o.name.slice(at) : o.name;
    const words = `${post} ${pre}`
      .replace(/[[\]()]/g, " ")
      .replace(/\b(?:secret\s*lair(?:\s*drop)?(?:\s*series)?|superdrop|drop|edition|traditional|rainbow|galaxy|etched|textured|non[\s-]*foil|foil|regular|english|mtg|magic:?\s*the\s*gathering)\b/gi, " ")
      .replace(/\s*[-:–—]\s*(?=[-:–—]|$)/g, " ")
      .replace(/^\s*[-:–—x×]\s*/i, "")
      .replace(/\s+:/g, ":")
      .replace(/\s{2,}/g, " ")
      .trim();
    const room = PRODUCT_TITLE_MAX - tail.length - "MTG Secret Lair ".length - finish.length;
    if (words && words.length <= room) return seoTitle(`MTG Secret Lair ${words}${finish}${tail}`);
    // Too long: its first words AND its last two ("Dungeons & Dragons: Death … Beholder II"), so siblings stay apart.
    const all = words.split(" ");
    const lastTwo = all.slice(-2).join(" ");
    for (let n = all.length - 3; n > 0; n--) {
      const own = `${all.slice(0, n).join(" ").replace(/[\s,:;–—&-]+$/, "")} … ${lastTwo}`;
      if (own.length <= room) return seoTitle(`MTG Secret Lair ${own}${finish}${tail}`);
    }
  }
  const set = o.setCode ? SET_BY_CODE.get(o.setCode) : undefined;
  const setName = set ? spokenName(set) : "";
  // Before cutting words, say the SET the way players do: the words that tell a set's products apart (a Commander deck's name, a scene
  // box's) are usually after it, and cutting from the end loses them. Then shorter words, then the product's own name after "…".
  const said = set ? withSetAs(o.name, set, setName) : null;
  if (set && said) {
    const { own, kind } = ownName(said, setName) ?? { own: "", kind: "" };
    // "Final Fantasy Commander Deck - FINAL FANTASY VII Limit Break": the own name says the set already.
    const twice = own && setSources(set).some((src) => new RegExp(`^${src}\\b`, "i").test(own));
    const tries = twice ? [said, ...shorterWords(`${own} ${kind}`), ...shorterWords(own)] : [...shorterWords(said), ...(own ? shorterWords(`${setName} … ${own}`) : [])];
    for (const words of tries) {
      const t = titled(withMtg(words));
      if (t) return t;
    }
  }
  // Still too long: the set (or, without one, the name's start) and as many of the name's last words as fit.
  {
    const lead = set ? `MTG ${setName} … ` : "MTG … ";
    const words = (said ?? o.name).split(/\s+/);
    let end = "";
    for (let i = words.length - 1; i >= 0; i--) {
      const next = `${words[i]} ${end}`.trim();
      if (`${lead}${next}${tail}`.length > PRODUCT_TITLE_MAX) break;
      end = next;
    }
    end = end.replace(/^[-:–—,]\s*/, "");
    // Without a set, the start names the product ("Secret Lair x Hatsune Miku"): keep the start AND the last words.
    if (!set) {
      const last = o.name.split(/\s+/).slice(-2).join(" ");
      const head = withMtg(shortName(o.name, PRODUCT_TITLE_MAX - tail.length - last.length - 3));
      const both = `${head} … ${last}`;
      if (!head.endsWith(last) && `${both}${tail}`.length <= PRODUCT_TITLE_MAX) return seoTitle(`${both}${tail}`);
    } else if (end.split(" ").length >= 2) return seoTitle(`${lead}${end}${tail}`);
  }
  let fitted = withMtg(keepTypeName(said ?? o.name, PRODUCT_TITLE_MAX - tail.length, o.productType));
  // shortName counts the "MTG " it will need from the full name; a name whose only "MTG" is cut away still gets one: shrink until it fits.
  for (let max = PRODUCT_TITLE_MAX - tail.length - 4; `${fitted}${tail}`.length > PRODUCT_TITLE_MAX && max > 12; max -= 4) fitted = withMtg(keepTypeName(said ?? o.name, max, o.productType));
  return seoTitle(`${fitted}${tail}`);
}

// ─── Telling siblings apart ────────────────────────────────────────────────────

/**
 * A name as the distinct title reads it, after its lead ("MTG <the set as players say it> ", or "MTG Secret Lair " for a drop): the
 * set's name and "Secret Lair" taken out wherever they stand (the lead says them), then the shortName noise ("English", "MTG", "Edition").
 */
function titleWords(name: string, setCode?: string | null, productType?: string): { lead: string; units: string[] } {
  const set = setCode ? SET_BY_CODE.get(setCode) : undefined;
  const lair = !set && productType === "Secret Lair Drop";
  let text = fold(name);
  for (const src of set ? setSources(set) : []) text = text.replace(new RegExp(`\\b${src}\\b`, "gi"), " ");
  if (lair) text = text.replace(/\bSecret\s*Lair(?:\s*Drop)?(?:\s*Series)?\s*:?(?:\s+x\b)?/gi, " ");
  text = text
    .replace(/\bUniverses Beyond\b/gi, " ")
    .replace(/\b(?:English|EN)\b/g, " ")
    .replace(/\bMagic:? The Gathering\b|\bMTG\b/gi, " ")
    .replace(/\s+Edition\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,:;–—&x-]+(?=\S)/i, (m) => (/^\s*x\s*$/i.test(m) || /[,:;–—&-]/.test(m) ? "" : m))
    .replace(/(?:\s*[-:–—]\s*){2,}/g, " - ")
    .trim();
  const units: string[] = [];
  // A number or a roman numeral stays with the word before it ("Vol. 1", "Beholder II"): alone it says nothing.
  for (const w of text.split(" ").filter(Boolean)) {
    if (units.length && /^(?:\d+|[IVX]+)[):,]?$/.test(w)) units[units.length - 1] += ` ${w}`;
    else units.push(w);
  }
  return { lead: set ? `MTG ${spokenName(set)} ` : lair ? "MTG Secret Lair " : "MTG ", units };
}

const wordKey = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']+/gu, "");
const keysOf = (units: readonly string[]) => new Set(units.flatMap((u) => u.split(" ").map(wordKey)).filter(Boolean));

/** A kept run of words, its edges tidied: no dash or colon at either end, no bracket or quote left open. */
function tidyRun(units: readonly string[]): string {
  let t = units.join(" ").replace(/^[\s,:;–—&-]+/, "").replace(/[\s,:;–—&-]+$/, "");
  for (const [open, close] of [["(", ")"], ["[", "]"]] as const) if (t.includes(open) !== t.includes(close)) t = t.split(open).join("").split(close).join("");
  if ((t.match(/"/g) ?? []).length % 2) t = t.replace(/"/g, "");
  return t.trim();
}

/**
 * The title of a product whose short title another product of the region shares (2026-11-14: the US's four Warhammer 40,000
 * Collector's Edition Commander decks were all "MTG 40K … Commander Deck (Collector's Edition) price, US": the short title keeps the
 * name's LAST words, and a deck's own name is in the middle). Within the same 70 characters it keeps the name's own words, in order,
 * in one to three runs joined by "…", choosing the words that are rarest among the set's other products (a deck's name, "Collector",
 * "Vol. 1"; never only "Commander Deck"), and only a choice whose words are not all in another product's name, so the title cannot
 * describe a sibling. Every word is the name's own. Null when no such choice fits.
 */
const GAP_COST = 2;

function distinctTitle(o: ProductTitleInput, siblings: readonly TitleSibling[], taken: ReadonlySet<string>): SeoTitle | null {
  const { lead, units } = titleWords(o.name, o.setCode, o.productType);
  const tail = ` price, ${o.market}`;
  const room = PRODUCT_TITLE_MAX - lead.length - tail.length;
  const theirs = siblings.map((x) => keysOf(titleWords(x.name, x.setCode, x.productType).units));
  const unitKeys = units.map((u) => u.split(" ").map(wordKey).filter(Boolean));
  // How much a word tells this product apart: rarer among the set's products is more.
  const total = theirs.length + 1;
  const weight = new Map<string, number>();
  for (const k of unitKeys.flat()) weight.set(k, Math.log(total / (1 + theirs.filter((t) => t.has(k)).length)));
  const n = units.length;
  const options: { runs: [number, number][]; text: string; score: number; chars: number }[] = [];
  const consider = (runs: [number, number][]) => {
    const parts = runs.map(([a, b]) => tidyRun(units.slice(a, b)));
    if (parts.some((p) => !p)) return;
    // A run that does not start the name, or stops before its end, is marked with "…".
    let text = parts.join(" … ");
    const cutStart = runs[0][0] > 0;
    const cutEnd = runs[runs.length - 1][1] < n;
    if (cutStart) text = `… ${text}`;
    if (cutEnd) text = `${text} …`;
    if (text.length > room) return;
    // Each word counts once, and each cut costs about as much as a word only a few of the set's products share.
    let score = -GAP_COST * (runs.length - 1 + (cutStart ? 1 : 0) + (cutEnd ? 1 : 0));
    for (const k of new Set(runs.flatMap(([a, b]) => unitKeys.slice(a, b).flat()))) score += weight.get(k) ?? 0;
    options.push({ runs, text, score, chars: parts.reduce((s, p) => s + p.length, 0) });
  };
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b <= n; b++) {
      consider([[a, b]]);
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d <= n; d++) {
          consider([[a, b], [c, d]]);
          if (a === 0) for (let e = d + 1; e < n; e++) consider([[a, b], [c, d], [e, n]]);
        }
    }
  options.sort((x, y) => y.score - x.score || y.chars - x.chars);
  for (const { runs, text } of options) {
    const kept = new Set(runs.flatMap(([a, b]) => unitKeys.slice(a, b).flat()));
    if (theirs.some((t) => [...kept].every((k) => t.has(k)))) continue;
    const t = seoTitle(`${lead}${text}${tail}`);
    if (!taken.has(shownTitle(t))) return t;
  }
  return null;
}
