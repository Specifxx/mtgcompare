// Reading a store's catalogue: Shopify's public /collections/<handle>/products.json
// and WooCommerce's public Store API (/wp-json/wc/store/v1). Both are the
// storefronts' own unauthenticated read endpoints — the same ones Rift Compare
// reads — and both are checked against the store's robots.txt first.
//
// Everything is normalised to FeedProduct so the importer has one code path.
import { RateLimitedError, REQUEST_DELAY_MS, get, robotsAllows, sleep } from "./scrape-http";
import { isCounterTagged, isPickupOnly, isTitledNotPosted, pickupText } from "./pickup-only";
import { inviteOnlyUrl, inviteText, isInviteOnly } from "./invite-only";
import { decodeEntities } from "./sealed-title";
import type { GoogleFeedItem } from "./google-shopping-feed";

export interface FeedVariant {
  // Shopify's variant id (other platforms leave it out): the cart link's key (lib/checkout-link.ts).
  id?: number;
  priceCents: number;
  available: boolean;
  title?: string; // Shopify variant title: "Default Title", "Single Tin", "Display (10)", …
  // Shopify's requires_shipping. False is a variant the store never posts (pickup only, a service): never a listing (importer priceOf).
  requiresShipping?: boolean;
  // How many the seller has at this price, where the source says (TCGplayer's listing quantity; Shopify's feed does not): a single
  // unit is a price the next buyer takes (Reddit feedback, 2026-12-21: "$94 became $108 at TCGplayer").
  quantity?: number;
}

export interface FeedProduct {
  id: string; // handle (Shopify) or product id (Woo) — dedupes a product seen in two collections
  title: string;
  url: string;
  imageUrl: string | null;
  // Pixel size of imageUrl when the feed says (Shopify's images[] carries
  // width/height): the importer prefers a big photo over a thumbnail.
  imageWidth?: number;
  imageHeight?: number;
  variants: FeedVariant[];
  currency: string | null; // stated by the feed (Woo); Shopify's feed doesn't say
  // The title, tags or description say the item is collected from the store, never posted (src/lib/pickup-only.ts): the importer
  // leaves the product out, since the store's measured postage does not apply and a visitor elsewhere cannot buy it.
  pickupOnly?: boolean;
  // Invitation only, raffle, lottery or draw (src/lib/invite-only.ts): not a price a visitor can pay; the importer leaves it out.
  inviteOnly?: boolean;
}

export interface CollectionRead {
  handle: string;
  ok: boolean; // false = 404 / blocked / unreadable (not "empty")
  products: FeedProduct[];
  // A page after the first failed: `products` is only the start of the
  // collection. The importer refuses the whole store read rather than replace
  // its rows with a fraction of its catalogue.
  truncatedAtPage?: number;
}

// ── Shopify ─────────────────────────────────────────────────────────────────

interface ShopifyVariantRaw {
  id?: number;
  price?: string;
  available?: boolean;
  title?: string;
  requires_shipping?: boolean;
}
interface ShopifyProductRaw {
  handle: string;
  title: string;
  url?: string; // not Shopify's: a non-Shopify store serving the same format links its own product page
  body_html?: string;
  tags?: string[] | string;
  variants?: ShopifyVariantRaw[];
  images?: { src?: string; width?: number; height?: number }[];
}

const SHOPIFY_PAGE = 250;

// The collection handle that means "the store's whole catalogue": /products.json
// rather than /collections/<handle>/products.json. For a store that serves
// Shopify's feed format without Shopify's collections (L'Atelier TCG's own
// platform). Read strictly, like any non-Magic collection: a title must say
// Magic (or MTG) outright, so the store's other games never reach identify().
export const WHOLE_CATALOGUE = "*";

/** The feed's own product link, if it is on the store's origin; else Shopify's /products/<handle>. */
function productUrl(base: string, p: ShopifyProductRaw): string {
  try {
    if (p.url && new URL(p.url).origin === new URL(base).origin) return p.url;
  } catch {
    // an unparsable url falls back to the Shopify path
  }
  return `${base}/products/${p.handle}`;
}

export async function readShopifyCollection(
  base: string,
  handle: string,
  opts: { country?: string | null; maxPages?: number } = {},
): Promise<CollectionRead> {
  const path = handle === WHOLE_CATALOGUE ? "/products.json" : `/collections/${handle}/products.json`;
  const allowed = await robotsAllows(base);
  if (!allowed(path)) return { handle, ok: false, products: [] };
  const products: FeedProduct[] = [];
  const maxPages = opts.maxPages ?? 8;
  for (let page = 1; page <= maxPages; page++) {
    if (page > 1) await sleep(REQUEST_DELAY_MS);
    const qs = new URLSearchParams({ limit: String(SHOPIFY_PAGE), page: String(page) });
    if (opts.country) qs.set("country", opts.country);
    const data = (await get(`${base}${path}?${qs}`)) as { products?: ShopifyProductRaw[] } | null;
    if (!data || !Array.isArray(data.products)) {
      if (page === 1) return { handle, ok: false, products: [] };
      return { handle, ok: true, products, truncatedAtPage: page };
    }
    for (const p of data.products) {
      products.push({
        id: p.handle,
        title: decodeEntities(p.title ?? ""),
        url: productUrl(base, p),
        imageUrl: p.images?.[0]?.src ?? null,
        imageWidth: p.images?.[0]?.width,
        imageHeight: p.images?.[0]?.height,
        variants: (p.variants ?? [])
          .map((v) => ({
            ...(typeof v.id === "number" ? { id: v.id } : {}),
            priceCents: Math.round(parseFloat(v.price ?? "0") * 100),
            available: v.available === true,
            title: v.title,
            ...(typeof v.requires_shipping === "boolean" ? { requiresShipping: v.requires_shipping } : {}),
          }))
          .filter((v) => Number.isFinite(v.priceCents) && v.priceCents > 0),
        currency: null,
        pickupOnly: isTitledNotPosted(p.title) || isPickupOnly(pickupText([p.title, Array.isArray(p.tags) ? p.tags.join(", ") : p.tags, p.body_html])),
        inviteOnly:
          isInviteOnly(inviteText([p.title, Array.isArray(p.tags) ? p.tags.join(", ") : p.tags, p.body_html, ...(p.variants ?? []).map((v) => v.title)])) ||
          inviteOnlyUrl(productUrl(base, p)),
      });
    }
    if (data.products.length < SHOPIFY_PAGE) break;
  }
  return { handle, ok: true, products };
}

/**
 * The shop's BASE currency and home country (Shopify /meta.json).
 *
 * Not /cart.js: that reports the currency Shopify Markets picked for the
 * visitor's IP, so from a US machine (this one, and every GitHub Actions
 * runner) an AUD store answers "USD". The same geo-conversion applies to the
 * product feed itself, which is why every feed read passes ?country= with the
 * store's own country — without it a A$350 box reads as 251.00.
 */
export async function shopifyMeta(base: string, country?: string | null): Promise<{ currency: string | null; country: string | null }> {
  const meta = (await get(`${base}/meta.json`)) as { currency?: string; country?: string } | null;
  if (meta?.currency) return { currency: meta.currency, country: meta.country ?? null };
  // Some shops answer /meta.json with a 500. The storefront page states the
  // currency it is pricing in; asked for the store's own country, that is the
  // currency the feed will quote.
  if (!country) return { currency: null, country: null };
  const html = (await get(`${base}/?country=${country}`, "text")) as string | null;
  const active = html?.match(/Shopify\.currency\s*=\s*\{\s*"active"\s*:\s*"([A-Z]{3})"/)?.[1] ?? null;
  const shopCountry = html?.match(/Shopify\.country\s*=\s*"([A-Z]{2})"/)?.[1] ?? null;
  return { currency: active, country: shopCountry };
}

// Collection handles that are never sealed Magic, whatever else they say. (Until 24 December 2026 this was DexCompare's list and refused
// "magic" and "mtg" themselves, so no shop's Magic collection was ever found from its sitemap.)
const HANDLE_EXCLUDE =
  /\.(?:jpe?g|png|gif|webp|svg)$|singles?(?!-?(?:packs?|boosters?))|graded|psa|cgc|bgs|slab|japan|jpn|\bjp\b|-jp-|jp-|chinese|korean|\bkr\b|thai|indonesian|code|online|accessor|suppl|sleeve|binder|playmat|deck-?box|toploader|plush|figure|toy|funko|lego|apparel|cloth|merch|yugioh|yu-gi-oh|one-piece|onepiece|pok[eé]mon|lorcana|digimon|dragon-?ball|flesh|star-?wars|weiss|union-arena|gundam|riftbound|sport|basketball|nba|nfl|afl|nrl|football|soccer|baseball|ufc|wwe|f1|board-?game|dice|miniatur|warhammer|paint|break|sale-|clearance|vintage-(?:basketball|sports)|proxy|custom|mystery|repack/i;
const HANDLE_MAGIC = /\bmtg|mtg-|magic/i;
const HANDLE_SEALED = /sealed|booster|commander|precon|secret-?lair|prerelease|starter|jumpstart|draft|etb|elite-?trainer|bundle|collection-?box|collections|premium|\btins?\b|-tins?\b|tins?-|blister|\bpacks?\b|-packs?\b|packs?-|case|display/i;
const HANDLE_PREORDER = /^(?:all-|tcg-|tcgs-|card-games?-|trading-card-games?-|new-)?pre-?orders?(?:-[a-z]+)?$|^new-releases?$|^new-arrivals$/i;
const HANDLE_GENERIC_SEALED = /^(?:all-|tcg-)?(?:sealed(?:-products?)?|booster-box(?:es)?|elite-trainer-box(?:es)?|etbs?|booster-bundles?|bundles?|booster-packs?|collection-box(?:es)?|tins)$/i;

/**
 * How promising a collection handle is for Magic sealed, or null to skip it.
 * Higher is better. Magic + sealed words beat a bare "magic" collection
 * (which usually also holds thousands of singles), which beats a store-wide
 * sealed or pre-order collection (read strictly — see importer).
 */
export function scoreCollection(handle: string): number | null {
  const h = handle.toLowerCase();
  if (HANDLE_EXCLUDE.test(h)) return null;
  const magic = HANDLE_MAGIC.test(h);
  const sealed = HANDLE_SEALED.test(h);
  if (magic && sealed) return 10 + (/english|-en$|^en-/.test(h) ? 1 : 0) - (h.length > 60 ? 1 : 0);
  if (magic && /^(?:all-)?(?:english-)?(?:mtg|magic(?:-the-gathering)?)(?:-tcg|-trading-card-game|-cards)?(?:-english)?$/.test(h)) return 7;
  if (magic) return 3; // per-set / themed Magic collections
  if (HANDLE_GENERIC_SEALED.test(h)) return 5;
  if (HANDLE_PREORDER.test(h)) return 4;
  return null;
}

/** Is a collection Pokémon-specific? Titles from any other collection must say "Pokémon" outright. */
export function isMagicCollection(handle: string): boolean {
  return HANDLE_MAGIC.test(handle);
}

/** Every collection handle the store's sitemap names. */
export async function sitemapCollections(base: string): Promise<string[]> {
  const allowed = await robotsAllows(base);
  if (!allowed("/sitemap.xml")) return [];
  const index = (await get(`${base}/sitemap.xml`, "text")) as string | null;
  let maps = index
    ? [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&")).filter((u) => /sitemap_collections/i.test(u))
    : [];
  if (!maps.length) maps = [`${base}/sitemap_collections_1.xml`];
  const handles = new Set<string>();
  for (const [i, url] of maps.slice(0, 6).entries()) {
    if (i > 0) await sleep(REQUEST_DELAY_MS);
    const xml = (await get(url, "text")) as string | null;
    if (!xml) continue;
    for (const m of xml.matchAll(/\/collections\/([^<\/?#"\s]+)/g)) handles.add(decodeURIComponent(m[1]));
  }
  return [...handles];
}

/** Ranked candidate collections for discovery (best first). */
export function rankCollections(handles: string[]): string[] {
  return handles
    .map((h) => ({ h, s: scoreCollection(h) }))
    .filter((x): x is { h: string; s: number } => x.s != null)
    .sort((a, b) => b.s - a.s || a.h.length - b.h.length)
    .map((x) => x.h);
}

// A shop's Magic stock counts as found at this many sealed products (scripts/probe-stores.ts asks a new shop for the same).
const FOUND_SEALED = 3;

/**
 * Do the collections we know of still sell a few sealed products? A shop that moves its stock to a new collection often leaves a sold-out
 * product or two (or another game's) in the old one: it answers, it is not empty, and nothing in it can be bought.
 */
export function sellsSealed(reads: CollectionRead[], sealed: (title: string) => boolean): boolean {
  const ids = new Set(reads.flatMap((r) => r.products).filter((p) => p.variants.some((v) => v.available) && sealed(p.title)).map((p) => p.id));
  return ids.size >= FOUND_SEALED;
}

// Handles Shopify shops commonly give their Magic collection, sealed ones first.
export const CONVENTIONAL_MAGIC = ["magic-the-gathering-sealed", "mtg-sealed", "magic-the-gathering", "mtg", "magic-sealed", "mtg-sealed-products"];

/**
 * A shop's Magic collections when every one we knew of is empty: it renamed them. First the best its sitemap names; many shops leave
 * collections out of it, so where none of those Magic collections holds a few sealed
 * products the usual handles are asked, up to the first that does.
 * `answers`: the shop served the collections we asked for, only empty. One that served none of them is not asked for guesses.
 * `sealed`: is a title a sealed product we list? A collection of single cards must not end the search.
 */
export async function findMagicCollections(
  store: { base: string; collections: string[] },
  opts: { answers: boolean; sealed: (title: string) => boolean; read: (handle: string) => Promise<CollectionRead> },
): Promise<CollectionRead[]> {
  const holdsSealed = (r: CollectionRead) => r.ok && new Set(r.products.filter((p) => opts.sealed(p.title)).map((p) => p.id)).size >= FOUND_SEALED;
  const asked = new Set(store.collections);
  const reads: CollectionRead[] = [];
  for (const handle of rankCollections(await sitemapCollections(store.base)).filter((h) => !asked.has(h)).slice(0, 8)) {
    asked.add(handle);
    reads.push(await opts.read(handle));
  }
  if (!opts.answers || reads.some((r) => isMagicCollection(r.handle) && holdsSealed(r))) return reads;
  for (const handle of CONVENTIONAL_MAGIC.filter((h) => !asked.has(h))) {
    let r: CollectionRead;
    try {
      r = await opts.read(handle);
    } catch (e) {
      // Turned away on a guess: stop asking, and keep what the shop had already served.
      if (e instanceof RateLimitedError && reads.some((x) => x.products.length)) return reads;
      throw e;
    }
    reads.push(r);
    if (holdsSealed(r)) break;
  }
  return reads;
}

// ── WooCommerce ─────────────────────────────────────────────────────────────

export const WOO_API = "/wp-json/wc/store/v1";

export interface WooProductRaw {
  id: number;
  name: string;
  type?: string;
  permalink: string;
  is_in_stock: boolean;
  is_purchasable?: boolean;
  description?: string;
  short_description?: string;
  images?: { src?: string }[];
  tags?: { name?: string }[];
  prices?: { price?: string; currency_code?: string; currency_minor_unit?: number };
}
interface WooCategoryRaw {
  id: number;
  name: string;
  slug: string;
  count?: number;
}

/** One product of the Store API as the importer reads it. Its tags count like a Shopify product's: "In store only", "Raffle". */
export function wooProduct(p: WooProductRaw): FeedProduct | null {
  // A variable product's options (1 pack / 3 packs / box…) have different
  // prices the Store API doesn't list per option — we can't tell which one a
  // sealed product is, so it is skipped rather than guessed.
  if (p.type && p.type !== "simple") return null;
  const minor = p.prices?.currency_minor_unit ?? 2;
  const raw = Number(p.prices?.price ?? "0");
  if (!Number.isFinite(raw) || raw <= 0) return null;
  const priceCents = Math.round((raw / Math.pow(10, minor)) * 100);
  const tags = (p.tags ?? []).map((t) => decodeEntities(t.name ?? "")).filter(Boolean);
  return {
    id: String(p.id),
    title: decodeEntities(p.name ?? ""),
    url: p.permalink,
    imageUrl: p.images?.[0]?.src ?? null,
    variants: [{ priceCents, available: p.is_in_stock === true && p.is_purchasable !== false }],
    currency: p.prices?.currency_code ?? null,
    pickupOnly: isTitledNotPosted(p.name) || isPickupOnly(pickupText([p.name, tags.join(", "), p.short_description, p.description])) || isCounterTagged(p.permalink, tags),
    inviteOnly: isInviteOnly(inviteText([p.name, tags.join(", "), p.short_description, p.description])) || inviteOnlyUrl(p.permalink),
  };
}

export async function wooCategories(base: string): Promise<WooCategoryRaw[]> {
  const out: WooCategoryRaw[] = [];
  for (let page = 1; page <= 5; page++) {
    const cats = (await get(`${base}${WOO_API}/products/categories?per_page=100&page=${page}`)) as WooCategoryRaw[] | null;
    if (!Array.isArray(cats) || !cats.length) break;
    out.push(...cats);
    if (cats.length < 100) break;
    await sleep(REQUEST_DELAY_MS);
  }
  return out;
}

/** Products in one Woo category (by slug), or a keyword search when `slug` starts with "search:". */
export async function readWooCategory(
  base: string,
  slug: string,
  categoryIds: Map<string, number>,
  maxPages = 10,
): Promise<CollectionRead> {
  const allowed = await robotsAllows(base);
  if (!allowed(`${WOO_API}/products`)) return { handle: slug, ok: false, products: [] };
  let filter: string;
  if (slug.startsWith("search:")) filter = `search=${encodeURIComponent(slug.slice(7))}`;
  else {
    const id = categoryIds.get(slug);
    if (id == null) return { handle: slug, ok: false, products: [] };
    filter = `category=${id}`;
  }
  const products: FeedProduct[] = [];
  for (let page = 1; page <= maxPages; page++) {
    if (page > 1) await sleep(REQUEST_DELAY_MS);
    const data = (await get(`${base}${WOO_API}/products?per_page=100&page=${page}&${filter}`)) as WooProductRaw[] | null;
    if (!Array.isArray(data)) {
      if (page === 1) return { handle: slug, ok: false, products: [] };
      return { handle: slug, ok: true, products, truncatedAtPage: page };
    }
    for (const p of data) {
      const fp = wooProduct(p);
      if (fp) products.push(fp);
    }
    if (data.length < 100) break;
  }
  return { handle: slug, ok: true, products };
}

// ── Google Shopping feed (lib/google-shopping-feed.ts) ──────────────────────

/** One Google Shopping feed item as a listing. A pre-order counts as buyable (as a Shopify pre-order does); a back-order does not. */
export function feedItemProduct(i: GoogleFeedItem): FeedProduct {
  return {
    id: i.id,
    title: decodeEntities(i.title),
    url: i.link,
    imageUrl: i.imageUrl,
    variants: [{ priceCents: i.priceCents, available: i.availability === "in_stock" || i.availability === "preorder" }],
    currency: i.currency,
    pickupOnly: isTitledNotPosted(i.title) || isPickupOnly(pickupText([i.title, i.productType])),
    inviteOnly: isInviteOnly(inviteText([i.title, i.productType])) || inviteOnlyUrl(i.link),
  };
}
