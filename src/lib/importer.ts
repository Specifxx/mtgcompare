// The import: read every store's Magic sealed listings and replace the
// current state in the database. Runs from scripts/import.ts (GitHub Actions),
// never on a request path — it reads whole tables on purpose (src/lib/db.ts).
//
// Per store, in order:
//   1. Currency guard — the store must charge in its market's currency, or
//      nothing it lists is written (a C$ price must never render as US$).
//   2. Read its configured collections, passing ?country= so a Shopify
//      Markets store answers in its market's currency (feedCountry in stores.ts).
//      If those sell nothing we list, look for others in its sitemap.
//   3. identify() every title (src/lib/sealed-title.ts) and keep the store's
//      best listing per product: in stock first, then cheapest, and never below
//      the product type's price floor.
//   4. Only after a SUCCESSFUL read are the store's rows replaced. A failed
//      read keeps the old rows, which age into "unknown" after OFFER_STALE_H (24) hours. So
//      does a read cut off part-way, or one with under half the listings the
//      store had last time, unless the run before saw the same (guardReads).
//
// TCGplayer (src/lib/tcgplayer.ts) is read the same way as one more US source:
// its catalogue comes back as FeedProducts and goes through the same identify(),
// floors and one-row-per-product rule, and a failed read keeps its rows too.
//
// Then every product's per-market summary (ProductStat) and every store's
// health (StoreStat) is recomputed from the stored offers.
import { createHash } from "node:crypto";
import { listingKeyUrl, withShopifyVariant } from "./checkout-link";
import { prisma } from "./db";
import {
  findMagicCollections,
  isMagicCollection,
  readShopifyCollection,
  readWooCategory,
  shopifyMeta,
  wooCategories,
  type CollectionRead,
  type FeedProduct,
  feedItemProduct,
  WHOLE_CATALOGUE,
} from "./feeds";
import { readGoogleShoppingFeed } from "./google-shopping-feed";
import { CONTACT_EMAIL, SITE_URL } from "./site";

// Who we are when we read a feed a shop sent us: an honest name, unlike the storefront reads' browser UA (scrape-http.ts).
const FEED_USER_AGENT = `MTGCompareBot/1.0 (+${SITE_URL}; ${CONTACT_EMAIL})`;
import { pageStockVerdict, policyPostsNothing, shopRefusal } from "./page-stock-check";
import { get as getPage, RateLimitedError, REQUEST_DELAY_MS, robotsAllows, SCRAPE_HEADERS, sleep } from "./scrape-http";
import { readHtmlCategory, type HtmlPlatform } from "./storefront-html";
import { usMsrpCents } from "./rrp";
import { boxOfPack, canonicalName, cleanName, floorCents, foreignByHandle, fromRoughUsdCents, identify, isIdentity, MARKET_FLOOR_SHARE, roughUsdCents, slugify, type SealedIdentity, type TypeKey } from "./sealed-title";
import { optionFaults, otherProducts, type OptionFault, type OptionProduct } from "./listing-options";
import { headlineOffer, offerStock } from "./sealed-offers";
import { closedHosts } from "./closed-shops";
import { hostOf, loadDenylist } from "./denylist";
import { feedCountry, SOURCES, STORE_BY_KEY, isMarketplace, storeCurrency, TCGPLAYER, type StoreConfig } from "./stores";
import { isTcgImage, readTcgplayerCatalogue, tcgFeedProducts, tcgImageExists, tcgMarketProducts, tcgPhotoProducts } from "./tcgplayer";
import { SHIPPING } from "./shipping";
import { readTcgMarket, tcgIdOfUrl, writeTcgMarket } from "./tcg-market";
import { PREORDER_WORDS, type PreorderTitle } from "./set-discovery";

export interface ImportRow {
  identity: SealedIdentity;
  title: string;
  url: string;
  priceCents: number;
  inStock: boolean;
  imageUrl: string | null;
  imageArea?: number; // pixels, when the feed said (feeds.ts)
  quantity?: number; // units at this price, where the source says (TCGplayer only; feeds.ts FeedVariant)
}

export interface StoreRead {
  store: StoreConfig;
  ok: boolean;
  error: string | null;
  rows: ImportRow[];
  packs?: ImportRow[]; // every listing read as a single booster, not only the cheapest of each (boxesTitledAsPacks)
  products: number; // feed products read, before identify()
  rediscovered: boolean;
  ms: number;
  // Why an ok read may be incomplete (a feed cut off part-way); guardReads
  // decides whether its rows may replace the store's current ones.
  partial?: string;
  optionsLeftOut?: OptionTally;
  // TCGplayer only: catalogue photos of products no seller lists at a real price (photosFromCatalogue) or whose only ask was refused
  // (dropPlaceholderAsks). A photo, never a row.
  photos?: ImportPhoto[];
  underFloor?: UnderFloor[]; // listings their type's floor left out (admitUnderFloor, floorReport)
  market?: Map<string, number>; // TCGplayer only: its market price in US cents per product identity (marketByProduct)
}

/** A TCGplayer catalogue photo of one product identity, from a product with no buyable listing or a refused one. */
export interface ImportPhoto {
  identity: SealedIdentity;
  imageUrl: string;
}

/** A listing left out, or priced at a dearer option of its own, only because its price is under its type's floor (sealed-title.ts floorCents). */
export interface UnderFloor {
  product: FeedProduct;
  identity: SealedIdentity;
  priceCents: number;
  inStock: boolean;
}

// The photo HEAD sweep (sweepImages) runs 4 at a time for at most this long.
const IMAGE_SWEEP_MAX_MS = 5 * 60_000;
const MAX_PAGES = 8; // per collection: 2,000 products
const OFFER_TTL_DAYS = 14; // an offer not re-read for this long is deleted
// An in-stock price below 25% of the product's IN-STOCK median in that market
// is a mislisting (a pack filed as a box, a deposit variant). Not tighter: for
// out-of-print sets, one store selling old stock at the original price next to
// others asking collector prices is real, and it's the deal people want.
const LOW_OUTLIER = 0.25;
// The high side (dropHighOutliers), for STORE rows only: an in-stock price over
// this many times the product's in-stock median in the market is a lot the
// title didn't admit to ("Booster Pack x 50 (LIVE)" at 50x, a "Pack Bundle" at
// 53x) or a display filed as a unit. Small products are the ones sold by the
// handful, so they get the wider bar; a box, ETB or collection is only judged
// while its set is recent (HIGH_OUTLIER_MAX_AGE_DAYS) — an out-of-print box
// really can ask 3x the next store's old stock.
const HIGH_OUTLIER: Partial<Record<TypeKey, number>> = {
  "play-booster": 4,
  "collector-booster": 4,
  "draft-booster": 4,
  "set-booster": 4,
  "jumpstart-booster": 4,
  bundle: 4,
  "prerelease-pack": 4,
  "play-booster-box": 3,
  "collector-booster-box": 3,
  "draft-booster-box": 3,
  "set-booster-box": 3,
  "gift-bundle": 3,
  "commander-deck": 3,
};
const HIGH_OUTLIER_RECENT_ONLY = new Set<TypeKey>(["play-booster-box", "collector-booster-box", "draft-booster-box", "set-booster-box", "gift-bundle", "commander-deck"]);
const HIGH_OUTLIER_MAX_AGE_DAYS = 548; // 18 months
// A store whose in-stock prices sit under this share of the market median on
// SUSPECT_STORE_MIN products isn't selling at those prices: it shows "in stock"
// at the old MSRP on product that has long gone (tcgcarddepot listed 39 such
// products). Its rows are kept, as sold out, for the run.
const SUSPECT_STORE_SHARE = 0.5;
const SUSPECT_STORE_MIN = 5;
// …and that is a pattern only when it is a fifth or more of what the store has
// in stock at a comparable price: a genuinely cheap store (5 of 99 rows under
// half the median — shopverse, measured 2026-09) is a discounter, not a stale
// feed, and must not be flipped to sold out wholesale (and then to dormant).
// tcgcarddepot: 41 of 101.
const SUSPECT_STORE_MIN_RATE = 0.2;
// A store whose feed answers in another currency (feedCountry in stores.ts) asks the same multiple of everyone else's price on
// everything: 3.8x in złoty, 10.7x in Danish crowns. The dearest real store of either site sits at 2.1x (2026-12-22).
const OTHER_CURRENCY_MULTIPLE = 3;
const OTHER_CURRENCY_MIN = 5;
// A TCGplayer ask on an UNRELEASED set over this many times TPCi's US MSRP is a
// pre-release placeholder ($449.99 for a $59.99 PC ETB), not a price anyone
// will pay: the stores' pre-orders are at or near MSRP. Released sets keep
// every ask; there the market is the price.
const PRE_RELEASE_MSRP_MULTIPLE = 3;
// A store with this many listings and none in stock at the end of a run is
// dormant (see StoreStat.dormant); its rows don't count as "listed by".
const DORMANT_MIN_LISTED = 20;
// A marketplace ask over this multiple of what the stores ask for the same
// product (see dropPlaceholderAsks) is a placeholder, not a price. Generous on
// purpose: stores' sold-out listings often still show the original retail
// price, and out-of-print product really does sell for many times that on
// TCGplayer (a Fates Collide booster box at 4.5x, old checklanes at 5–9x).
// Measured 2026-09-28 over the 1,578 TCGplayer offers: the four asks over 20x
// were all placeholders ($188,888.88 for a Burning Shadows case, $1,203 for a
// blister the stores list at ~$14).
const MARKETPLACE_HIGH = 20;
// A case over this many times the same marketplace's price for one of the
// set's units is a placeholder. A real case holds 6–25 units (booster bundle
// cases, 25, list at 20–36x a bundle); the two over 60x asked 100x and 136x.
const CASE_MAX_UNITS = 60;
const CASE_UNIT: Partial<Record<TypeKey, TypeKey>> = { "play-booster-box-case": "play-booster-box", "collector-booster-box-case": "collector-booster-box", "bundle-case": "bundle" };
// A marketplace read that comes back with fewer than this share of the offers
// it had last time is broken (a short catalogue that still looked whole),
// unless it had only a handful to begin with.
const COVERAGE_FLOOR = 0.7;
const COVERAGE_MIN_ROWS = 50;
// The same for a store, looser: stores do clear out stock. What this catches
// is a store whose main collection failed while a small side collection (a
// pre-order page, one set's collection) read fine — 243 listings became 16.
const STORE_COVERAGE_FLOOR = 0.5;
const STORE_COVERAGE_MIN_ROWS = 20;
const COVERAGE_ERROR = "coverage dropped";
const CUT_OFF_ERROR = "feed cut off";

/** Options left out of their listing's price, by reason, and how many of those are priced as the product they are: one log line a run (runImport). */
export type OptionTally = Partial<Record<OptionFault | "placed", number>>;

/**
 * Pick the price a product lists at: the cheapest orderable option at or above the floor. An option that is not the product its
 * title names (a display, a set of decks, another language, opened, a seat at a prerelease, a single card's condition:
 * listing-options.ts) has no say, nor has one the store never posts (Shopify requires_shipping false: pickup only, a service). A
 * product whose feed text says "pickup only" is left out altogether (src/lib/pickup-only.ts), as is an invite-only one
 * (src/lib/invite-only.ts): a visitor elsewhere cannot buy it, and the store's measured postage does not apply.
 */
export function priceOf(p: FeedProduct, floor: number, product: OptionProduct, leftOut: OptionTally = {}): { priceCents: number; inStock: boolean; variantId?: number; quantity?: number } | null {
  if (p.pickupOnly || p.inviteOnly) return null;
  const faults = optionFaults(p.variants.map((v) => v.title), product);
  for (const f of faults) if (f) leftOut[f] = (leftOut[f] ?? 0) + 1;
  const priced = p.variants.filter((v, i) => !faults[i] && v.requiresShipping !== false && v.priceCents > 0);
  if (!priced.length) return null;
  const avail = priced.filter((v) => v.available);
  const inStock = avail.length > 0;
  const pool = (inStock ? avail : priced).filter((v) => v.priceCents >= floor);
  if (!pool.length) return null;
  const pick = pool.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
  return { priceCents: pick.priceCents, inStock, ...(inStock && pick.id != null ? { variantId: pick.id } : {}), ...(inStock && pick.quantity ? { quantity: pick.quantity } : {}) };
}

/** Is `a` a better listing of the same product than `b`? In stock beats sold out, then cheaper wins. */
function better(a: ImportRow, b: ImportRow): boolean {
  if (a.inStock !== b.inStock) return a.inStock;
  return a.priceCents < b.priceCents;
}

// Pre-orders that name no set we know (2026-11-26, owner: "new Magic sets go live the day pre-orders open"). A title refused as
// "no-set" that says it is a pre-order is a set Scryfall's list has not given us yet, or a spelling of a new set our name does not
// catch. The run collects them (capped), scripts/import.ts writes them to data/sets/unknown-preorders.json and the job summary, and
// the next set discovery (lib/set-discovery.ts) reads them as stores' evidence. Never a product: they only report.
const UNKNOWN_PREORDER_CAP = 500;
let UNKNOWN_PREORDERS: PreorderTitle[] = [];

/** The pre-order titles this process refused as naming no known set, deduplicated by store and title. */
export function unknownPreorders(): PreorderTitle[] {
  return UNKNOWN_PREORDERS;
}

function noteUnknownPreorder(store: StoreConfig, title: string): void {
  if (UNKNOWN_PREORDERS.length >= UNKNOWN_PREORDER_CAP || !PREORDER_WORDS.test(title)) return;
  if (UNKNOWN_PREORDERS.some((u) => u.store === store.key && u.title === title)) return;
  UNKNOWN_PREORDERS.push({ store: store.key, market: store.market, title: title.slice(0, 200) });
}

/** One listing of one product at the price priceOf gave it. */
function rowOf(store: StoreConfig, p: FeedProduct, identity: SealedIdentity, price: NonNullable<ReturnType<typeof priceOf>>): ImportRow {
  // The priced variant on the URL, in-stock Shopify rows only: the buy link opens the
  // store's checkout with exactly this item in the cart (lib/checkout-link.ts).
  const { variantId, ...priced } = price;
  const url = priced.inStock && store.platform === "shopify" ? withShopifyVariant(p.url, variantId) : p.url;
  const row: ImportRow = { identity, title: p.title, url, imageUrl: p.imageUrl, ...priced };
  if (p.imageUrl && p.imageWidth && p.imageHeight) row.imageArea = p.imageWidth * p.imageHeight;
  return row;
}

/**
 * A store's rows, one per product: the cheapest listing it has of each. A listing prices the product its title names, and each other
 * product its options sell (listing-options.ts otherProducts): the pack beside the box, a Secret Lair drop's foil beside its non-foil.
 */
export function rowsFromReads(store: StoreConfig, reads: CollectionRead[], leftOut: OptionTally = {}, packs: ImportRow[] = [], underFloor: UnderFloor[] = []): ImportRow[] {
  const best = new Map<string, ImportRow>();
  const seen = new Set<string>();
  const add = (p: FeedProduct, identity: SealedIdentity, tally?: OptionTally): boolean => {
    const floor = floorCents(identity.type, store.market);
    const price = priceOf(p, floor, identity, tally);
    const cheapest = priceOf(p, 0, identity);
    if (cheapest && cheapest.priceCents < floor) underFloor.push({ product: p, identity, priceCents: cheapest.priceCents, inStock: cheapest.inStock });
    if (!price) return false;
    const row = rowOf(store, p, identity, price);
    if (boxOfPack(identity)) packs.push(row);
    const prev = best.get(identity.groupKey);
    if (!prev || better(row, prev)) best.set(identity.groupKey, row);
    return true;
  };
  // Magic collections first: a listing also in "new-arrivals" may leave Magic out of its title there, and is judged once.
  const isStrict = (r: CollectionRead) => !isMagicCollection(r.handle) && !r.handle.startsWith("search:");
  for (const r of [...reads].sort((a, b) => Number(isStrict(a)) - Number(isStrict(b)))) {
    const strict = isStrict(r);
    for (const p of r.products) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const id = identify(p.title, { strict, market: store.market, options: p.variants.map((v) => v.title) });
      if (id === "no-set") noteUnknownPreorder(store, p.title);
      if (!isIdentity(id)) continue;
      // The URL handle names another language where the title does not (sealed-title.ts foreignByHandle).
      if (foreignByHandle(p.url, p.title)) continue;
      add(p, id, leftOut);
      for (const other of otherProducts(p.variants.map((v) => v.title), p.title, id, store.market)) {
        // The listing's photo is a drop's in either finish, but a box's is not its pack's.
        const imageUrl = other.identity.type === id.type ? p.imageUrl : null;
        const placed = add({ ...p, title: other.title, imageUrl, variants: other.options.map((i) => p.variants[i]) }, other.identity);
        if (placed) leftOut.placed = (leftOut.placed ?? 0) + other.options.length;
      }
    }
  }
  return [...best.values()];
}

/** Do these collections sell anything the import would list? A shop's whole catalogue counts as it stands: there is nothing else to look in. */
const sellsSomething = (store: StoreConfig, reads: CollectionRead[]): boolean =>
  rowsFromReads(store, reads).some((r) => r.inStock) || reads.some((r) => r.handle === WHOLE_CATALOGUE && r.products.length > 0);

async function readShopifyStore(store: StoreConfig): Promise<{ reads: CollectionRead[]; rediscovered: boolean; error: string | null }> {
  const expected = storeCurrency(store);
  const country = feedCountry(store);
  const meta = await shopifyMeta(store.base, country);
  if (meta.currency && meta.currency !== expected) {
    return { reads: [], rediscovered: false, error: `store now charges ${meta.currency}, market ${store.market} is ${expected}` };
  }
  const read = async (handle: string) => {
    await sleep(REQUEST_DELAY_MS);
    return readShopifyCollection(store.base, handle, { country, maxPages: MAX_PAGES });
  };
  const reads: CollectionRead[] = [];
  for (const handle of store.collections) reads.push(await read(handle));
  if (sellsSomething(store, reads)) return { reads, rediscovered: false, error: null };
  // Nothing we could list is on sale in the configured collections: the store may have renamed them. Shopify answers a gone collection with
  // an empty one, and a shop that moves its stock often leaves a sold-out box behind in the old one.
  const found = await findMagicCollections(store, { answers: reads.some((r) => r.ok), sealed: (title) => isIdentity(identify(title)), read });
  return { reads: [...reads, ...found], rediscovered: found.some((r) => r.products.length), error: null };
}

async function readWooStore(store: StoreConfig): Promise<{ reads: CollectionRead[]; rediscovered: boolean; error: string | null }> {
  const expected = storeCurrency(store);
  const cats = await wooCategories(store.base);
  const ids = new Map(cats.map((c) => [c.slug, c.id]));
  const reads: CollectionRead[] = [];
  for (const slug of store.collections) {
    await sleep(REQUEST_DELAY_MS);
    reads.push(await readWooCategory(store.base, slug, ids, MAX_PAGES));
  }
  let rediscovered = false;
  if (!sellsSomething(store, reads)) {
    reads.push(await readWooCategory(store.base, "search:magic the gathering", ids, MAX_PAGES));
    rediscovered = true;
  }
  const wrong = reads.flatMap((r) => r.products).find((p) => p.currency && p.currency !== expected);
  if (wrong) return { reads: [], rediscovered, error: `store now charges ${wrong.currency}, market ${store.market} is ${expected}` };
  return { reads, rediscovered, error: null };
}

// A store read from its server-rendered category pages (lib/storefront-html.ts):
// BigCommerce or Shopware. No rediscovery: a renamed category path is a failed
// read, which keeps yesterday's rows and shows on /admin as a store to fix.
// A store read from the Google Shopping XML feed it sent us (lib/google-shopping-feed.ts): one request a run, robots.txt
// of the feed's host obeyed (RFC 9309 wildcards), the feed's currency checked against the market's on every item. Its
// items are listings like any store's: identify() still decides what each title is.
async function readGoogleFeedStore(store: StoreConfig): Promise<{ reads: CollectionRead[]; rediscovered: boolean; error: string | null }> {
  if (!store.feed) return { reads: [], rediscovered: false, error: "googlefeed store has no feed URL" };
  const read = await readGoogleShoppingFeed(store.feed, store.base, storeCurrency(store), { userAgent: FEED_USER_AGENT });
  if (!read.ok) return { reads: [], rediscovered: false, error: read.error };
  const s = read.skipped;
  if (s.otherCondition || s.offHost || s.noPrice) console.log(`  ${store.key}: feed items left out: ${s.otherCondition} not new, ${s.offHost} off the shop's host, ${s.noPrice} no price`);
  return { reads: [{ handle: WHOLE_CATALOGUE, ok: true, products: read.items.map(feedItemProduct) }], rediscovered: false, error: null };
}

async function readHtmlStore(store: StoreConfig, platform: HtmlPlatform): Promise<{ reads: CollectionRead[]; rediscovered: boolean; error: string | null }> {
  const expected = storeCurrency(store);
  const reads: CollectionRead[] = [];
  for (const path of store.collections) {
    await sleep(REQUEST_DELAY_MS);
    reads.push(await readHtmlCategory(store.base, path, platform, expected, MAX_PAGES));
  }
  const wrong = reads.flatMap((r) => r.products).find((p) => p.currency && p.currency !== expected);
  if (wrong) return { reads: [], rediscovered: false, error: `store now charges ${wrong.currency}, market ${store.market} is ${expected}` };
  return { reads, rediscovered: false, error: null };
}

async function readTcgplayer(): Promise<{ reads: CollectionRead[]; rediscovered: boolean; error: string | null; photos: { id: string; title: string; imageUrl: string }[]; market: Map<string, number> }> {
  // The catalogue is TCGplayer's Pokémon product line, so its titles are read
  // like a store's Pokémon collection: they needn't say "Pokémon".
  const catalogue = await readTcgplayerCatalogue();
  // TCGplayer's market prices from the same read, for the price history chart's TCGplayer line (lib/tcg-market.ts): no extra request.
  await writeTcgMarket(catalogue);
  const products = tcgFeedProducts(catalogue);
  return { reads: [{ handle: "magic", ok: true, products }], rediscovered: false, error: null, photos: tcgPhotoProducts(catalogue), market: marketByProduct(tcgMarketProducts(catalogue)) };
}

/**
 * Catalogue photos → one photo per product identity, for products no seller lists on TCGplayer at a real price. The title is read by
 * the same rules as TCGplayer's listings, and a photo is kept only when exactly ONE catalogue product lands on that identity and no
 * listed TCGplayer row already has it: two products on one key (a play booster pack, its sleeved twin and the Play Pack) give neither
 * a photo. Pure (tests/tcgplayer.test.ts).
 */
export function photosFromCatalogue(rows: ImportRow[], photos: { id: string; title: string; imageUrl: string }[]): ImportPhoto[] {
  const listed = new Set(rows.map((r) => r.identity.groupKey));
  const byKey = new Map<string, ImportPhoto[]>();
  for (const p of photos) {
    const identity = identify(p.title, { strict: false, market: "US" });
    if (!isIdentity(identity) || listed.has(identity.groupKey)) continue;
    (byKey.get(identity.groupKey) ?? byKey.set(identity.groupKey, []).get(identity.groupKey)!).push({ identity, imageUrl: p.imageUrl });
  }
  return [...byKey.values()].filter((l) => l.length === 1).map(([p]) => p);
}

export async function readStore(store: StoreConfig): Promise<StoreRead> {
  const t0 = Date.now();
  try {
    const { reads, rediscovered, error, photos, market }: Awaited<ReturnType<typeof readShopifyStore>> & Partial<Pick<Awaited<ReturnType<typeof readTcgplayer>>, "photos" | "market">> =
      store.platform === "tcgplayer"
        ? await readTcgplayer()
        : store.platform === "woocommerce"
          ? await readWooStore(store)
          : store.platform === "bigcommerce" || store.platform === "shopware"
            ? await readHtmlStore(store, store.platform)
            : store.platform === "googlefeed"
              ? await readGoogleFeedStore(store)
              : await readShopifyStore(store);
    const products = reads.reduce((n, r) => n + r.products.length, 0);
    if (error) return { store, ok: false, error, rows: [], products, rediscovered, ms: Date.now() - t0 };
    // An empty read (every collection 404, a block page, a timeout) is a
    // failure, not "the store sold everything": keep yesterday's rows.
    if (!reads.some((r) => r.ok) || products === 0) {
      return { store, ok: false, error: "no products read", rows: [], products, rediscovered, ms: Date.now() - t0 };
    }
    // A feed that failed part-way (a timeout or 5xx on page 2+) looks like a
    // small, healthy catalogue. guardReads decides whether to trust it.
    const cut = reads.find((r) => r.truncatedAtPage);
    const partial = cut ? `${CUT_OFF_ERROR} at page ${cut.truncatedAtPage} of ${cut.handle}` : undefined;
    const optionsLeftOut: OptionTally = {};
    const packs: ImportRow[] = [];
    const underFloor: UnderFloor[] = [];
    const rows = rowsFromReads(store, reads, optionsLeftOut, packs, underFloor);
    const read: StoreRead = { store, ok: true, error: null, partial, rows, packs, products, rediscovered, ms: Date.now() - t0, optionsLeftOut, underFloor };
    if (photos?.length) read.photos = photosFromCatalogue(rows, photos);
    if (market?.size) read.market = market;
    return read;
  } catch (e) {
    const error = e instanceof RateLimitedError ? `rate limited: ${e.message}` : (e as Error).message || String(e);
    return { store, ok: false, error, rows: [], products: 0, rediscovered: false, ms: Date.now() - t0 };
  }
}

// When a single booster's title is on the box (boxesTitledAsPacks): a price of at least this many of the set's single packs, and between
// these shares of what its box costs.
const BOX_MIN_PACKS = 5;
const BOX_PRICE_SHARE = { min: 0.5, max: 1.6 };
// Titles that do say one pack, whatever the price.
const SAYS_ONE_PACK = /\bpacks?\b|\bsingles?\b|\bsleeved\b|\bblister\b|\b1\s*x\b|\bx\s*1\b/i;
const BOOSTER_LINES = ["play", "collector", "draft", "jumpstart"];

/**
 * Read a box that its shop titles as one booster as the box. About 60 shops call their booster boxes "Star Trek Play Booster" (justahobby,
 * derpycards, mypops), which reads as a single pack: on 22 December 2026 95 of them in stock were thrown away as packs at 20 times the price
 * (dropHighOutliers), and 200 sold-out ones stood on the packs' pages at $100 to $1,000. The price says which it is: it is that of the set's
 * box and of five or more of its packs, each against the other listings of every market (roughly in US$, in stock ones first). A title that
 * says "pack" or names two kinds of booster keeps its reading. Runs before the price checks. Returns how many listings it moved.
 */
export function boxesTitledAsPacks(reads: StoreRead[]): number {
  const asks = new Map<string, { all: number[]; inStock: number[] }>();
  for (const r of reads) {
    if (!r.ok || isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      const k = row.identity.groupKey;
      const a = asks.get(k) ?? asks.set(k, { all: [], inStock: [] }).get(k)!;
      const usd = roughUsdCents(row.priceCents, r.store.market);
      a.all.push(usd);
      if (row.inStock) a.inStock.push(usd);
    }
  }
  const middles = (key: string) => {
    const a = asks.get(key);
    return a ? [a.inStock, a.all].filter((v) => v.length >= 3).map(median) : [];
  };
  const isBox = (row: ImportRow, market: string): boolean => {
    const box = boxOfPack(row.identity);
    const title = row.title.toLowerCase();
    if (!box || SAYS_ONE_PACK.test(title) || BOOSTER_LINES.filter((l) => title.includes(l)).length > 1) return false;
    const usd = roughUsdCents(row.priceCents, market);
    const packs = middles(row.identity.groupKey);
    if (!packs.length || usd < Math.max(...packs) * BOX_MIN_PACKS) return false;
    return middles(box.groupKey).some((m) => usd >= m * BOX_PRICE_SHARE.min && usd <= m * BOX_PRICE_SHARE.max);
  };
  let moved = 0;
  for (const r of reads) {
    if (!r.ok || isMarketplace(r.store) || !r.packs?.length) continue;
    const boxes = new Set(r.packs.filter((row) => isBox(row, r.store.market)));
    if (!boxes.size) continue;
    // The shop's rows again, one per product: the packs without these listings, the boxes with them.
    const best = new Map(r.rows.filter((row) => !boxOfPack(row.identity)).map((row) => [row.identity.groupKey, row]));
    for (const p of r.packs) {
      const row = boxes.has(p) ? { ...p, identity: boxOfPack(p.identity)! } : p;
      const prev = best.get(row.identity.groupKey);
      if (!prev || better(row, prev)) best.set(row.identity.groupKey, row);
    }
    r.rows = [...best.values()];
    moved += boxes.size;
  }
  return moved;
}

/**
 * The lowest price believed for one product: its type's floor (sealed-title.ts floorCents), or less where TCGplayer's market price (US
 * cents, what the product sold for lately) says that this product sells near it or under it. Never more: an old box at its first price
 * beside others that ask a collector's is real, and the deal people want.
 */
export function believableFloor(type: TypeKey, market: string, marketUsCents: number | undefined): number {
  const floor = floorCents(type, market);
  const share = MARKET_FLOOR_SHARE[type];
  return share && marketUsCents ? Math.min(floor, Math.round(fromRoughUsdCents(marketUsCents * share, market))) : floor;
}

/**
 * TCGplayer's market price in US cents per product identity. Only an identity on which exactly one catalogue product lands has one: two
 * products read as one ("Marvel Super Heroes - Assemble & Play Box" and the set's Play Booster Display) speak for neither.
 */
export function marketByProduct(products: { title: string; marketCents: number | null }[]): Map<string, number> {
  const market = new Map<string, number>();
  const seen = new Set<string>();
  for (const p of products) {
    const identity = identify(p.title, { strict: false, market: "US" });
    if (!isIdentity(identity)) continue;
    if (seen.has(identity.groupKey)) market.delete(identity.groupKey);
    else if (p.marketCents) market.set(identity.groupKey, p.marketCents);
    seen.add(identity.groupKey);
  }
  return market;
}

/** The market prices of the last TCGplayer read (lib/tcg-market.ts), per product identity: for a run that did not read TCGplayer. */
async function lastMarketPrices(): Promise<Map<string, number>> {
  const prices = readTcgMarket()?.prices ?? {};
  const offers = await prisma.offer.findMany({ where: { store: TCGPLAYER.key }, select: { url: true, product: { select: { groupKey: true } } } });
  const market = new Map<string, number>();
  for (const o of offers) {
    const cents = prices[tcgIdOfUrl(o.url) ?? ""];
    if (cents) market.set(o.product.groupKey, cents);
  }
  return market;
}

/**
 * Show the listings of products that really sell under their type's floor. A floor is one guess per KIND of product (a scene box US$25);
 * TCGplayer's market price is what this very product sells for, so where it says the guess is too high, the listing is priced again with the
 * product's own floor (believableFloor). It joins the store's rows as any listing does: in stock first, then the cheapest. Runs when every
 * source is read, before the price checks, which judge these rows like all others. What it lets in leaves `underFloor`. Pure
 * (tests/importer.test.ts).
 */
export function admitUnderFloor(reads: StoreRead[], market: ReadonlyMap<string, number>): { store: StoreConfig; row: ImportRow }[] {
  const admitted: { store: StoreConfig; row: ImportRow }[] = [];
  for (const r of reads) {
    if (!r.ok || !r.underFloor?.length) continue;
    const best = new Map(r.rows.map((row) => [row.identity.groupKey, row]));
    r.underFloor = r.underFloor.filter(({ product, identity }) => {
      const floor = believableFloor(identity.type, r.store.market, market.get(identity.groupKey));
      const price = priceOf(product, floor, identity);
      if (!price || price.priceCents >= floorCents(identity.type, r.store.market)) return true;
      const row = rowOf(r.store, product, identity, price);
      const prev = best.get(identity.groupKey);
      if (!prev || better(row, prev)) best.set(identity.groupKey, row);
      admitted.push({ store: r.store, row });
      return false;
    });
    r.rows = [...best.values()];
  }
  return admitted;
}

const FLOOR_REPORT_LINES = 2_000;

/**
 * What the type floors (sealed-title.ts floorCents) kept off the pages in this run: one line per product, most listings in stock first, then the
 * listings themselves in a folded group. A floor is one guess for every product of a kind. A product that many shops have in stock under it
 * is one the guess is wrong for, and nothing else in a run says so: on 23 December 2026 the cheapest Marvel scene boxes on TCGplayer were
 * US$19.85 and US$22.65, under a floor of US$25 that kept them and every shop as cheap off their pages. Pure (tests/importer.test.ts).
 */
export function floorReport(reads: StoreRead[]): string[] {
  const byProduct = new Map<string, { store: StoreConfig; listing: UnderFloor }[]>();
  for (const r of reads)
    for (const listing of r.underFloor ?? []) {
      const key = listing.identity.groupKey;
      (byProduct.get(key) ?? byProduct.set(key, []).get(key)!).push({ store: r.store, listing });
    }
  if (!byProduct.size) return [];
  const inStock = (l: { listing: UnderFloor }[]) => l.filter((x) => x.listing.inStock).length;
  const products = [...byProduct].sort((a, b) => inStock(b[1]) - inStock(a[1]) || b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const all = products.flatMap(([, l]) => l);
  const lines = [`priced under their type's floor, so not shown at that price: ${all.length} listings of ${products.length} products, ${inStock(all)} of them in stock`];
  for (const [key, l] of products) if (inStock(l) >= 3) lines.push(`  ${key}: ${l.length} listings, ${inStock(l)} in stock`);
  lines.push("::group::every listing under its floor");
  for (const [key, l] of products)
    for (const { store, listing } of l) lines.push(`  ${key} | ${store.market} ${store.key} | ${listing.priceCents}${listing.inStock ? "" : " sold out"} | ${listing.product.title}`);
  return [...lines.slice(0, FLOOR_REPORT_LINES), "::endgroup::"];
}

/**
 * Drop in-stock rows priced far below the other stores' price for the same
 * product in the same market — a pack filed as a box, a deposit variant. Needs
 * three or more listings to have a median worth trusting.
 */
export function dropLowOutliers(reads: StoreRead[]): number {
  const prices = new Map<string, number[]>();
  for (const r of reads)
    for (const row of r.rows) {
      if (!row.inStock) continue; // sold-out asks aren't a market
      const k = `${r.store.market}|${row.identity.groupKey}`;
      (prices.get(k) ?? prices.set(k, []).get(k)!).push(row.priceCents);
    }
  const median = new Map<string, number>();
  for (const [k, v] of prices) {
    if (v.length < 3) continue;
    const s = [...v].sort((a, b) => a - b);
    median.set(k, s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2);
  }
  let dropped = 0;
  for (const r of reads) {
    r.rows = r.rows.filter((row) => {
      const m = median.get(`${r.store.market}|${row.identity.groupKey}`);
      if (m != null && row.inStock && row.priceCents < m * LOW_OUTLIER) {
        dropped++;
        console.warn(`  outlier dropped: ${r.store.key} "${row.title}" ${row.priceCents} vs median ${m}`);
        return false;
      }
      return true;
    });
  }
  return dropped;
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** In-stock median per market × product from the STORES' rows, where three or more stores have it. */
function inStockMedians(reads: StoreRead[]): Map<string, number> {
  const prices = new Map<string, number[]>();
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      if (!row.inStock) continue;
      const k = `${r.store.market}|${row.identity.groupKey}`;
      (prices.get(k) ?? prices.set(k, []).get(k)!).push(row.priceCents);
    }
  }
  const out = new Map<string, number>();
  for (const [k, v] of prices) if (v.length >= 3) out.set(k, median(v));
  return out;
}

function ageDays(releaseDate: string | undefined, today: Date): number {
  return releaseDate ? (today.getTime() - Date.parse(releaseDate)) / 86400_000 : Infinity;
}

/**
 * Drop a store's in-stock rows priced far ABOVE the other stores' in-stock
 * price for the same product in the same market (HIGH_OUTLIER): a lot or a
 * display the title didn't say. Marketplace rows are judged by
 * dropPlaceholderAsks instead. Needs three or more in-stock listings.
 */
export function dropHighOutliers(reads: StoreRead[], today = new Date()): number {
  const medians = inStockMedians(reads);
  let dropped = 0;
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    r.rows = r.rows.filter((row) => {
      const bar = HIGH_OUTLIER[row.identity.type];
      const m = medians.get(`${r.store.market}|${row.identity.groupKey}`);
      if (bar == null || m == null || !row.inStock || row.priceCents <= m * bar) return true;
      if (HIGH_OUTLIER_RECENT_ONLY.has(row.identity.type) && ageDays(row.identity.set?.releaseDate, today) > HIGH_OUTLIER_MAX_AGE_DAYS) return true;
      dropped++;
      console.warn(`  high outlier dropped: ${r.store.key} "${row.title}" ${row.priceCents} vs median ${m} (${bar}x)`);
      return false;
    });
  }
  return dropped;
}

/**
 * Stores whose "in stock" can't be believed: SUSPECT_STORE_MIN or more of
 * their in-stock prices (and SUSPECT_STORE_MIN_RATE of those with a market
 * median to compare with) sit under SUSPECT_STORE_SHARE of the market's in-stock
 * median. Every row of such a store is written as sold out this run (the
 * listing and its price stay on the page, ranked with the other sold-out ones).
 * Runs before dropLowOutliers, which would otherwise delete the worst of them
 * and leave the rest counted as the cheapest in stock.
 */
export function demoteSuspectStores(reads: StoreRead[]): { store: string; low: number }[] {
  const medians = inStockMedians(reads);
  const demoted: { store: string; low: number }[] = [];
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    let low = 0;
    let judged = 0;
    for (const row of r.rows) {
      const m = medians.get(`${r.store.market}|${row.identity.groupKey}`);
      if (m == null || !row.inStock) continue;
      judged++;
      if (row.priceCents < m * SUSPECT_STORE_SHARE) low++;
    }
    if (low < SUSPECT_STORE_MIN || low < judged * SUSPECT_STORE_MIN_RATE) continue;
    for (const row of r.rows) row.inStock = false;
    demoted.push({ store: r.store.key, low });
    console.warn(`  suspect stock: ${r.store.key} has ${low} in-stock prices under half the market median; its rows are written as sold out`);
  }
  return demoted;
}

/**
 * Reads whose prices are in another currency than their market's: in stock at OTHER_CURRENCY_MULTIPLE times the OTHER stores'
 * median or more on OTHER_CURRENCY_MIN products, and on half of all those two other stores have too. The read is refused (the
 * store's last good rows stay). Runs before the other price checks, whose medians these prices would lift.
 */
export function refuseOtherCurrency(reads: StoreRead[]): { store: string; multiple: number }[] {
  const prices = new Map<string, { store: string; cents: number }[]>();
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      if (!row.inStock) continue;
      const k = `${r.store.market}|${row.identity.groupKey}`;
      (prices.get(k) ?? prices.set(k, []).get(k)!).push({ store: r.store.key, cents: row.priceCents });
    }
  }
  const refused: { store: string; multiple: number }[] = [];
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    const multiples: number[] = [];
    for (const row of r.rows) {
      if (!row.inStock) continue;
      const others = prices.get(`${r.store.market}|${row.identity.groupKey}`)!.filter((p) => p.store !== r.store.key);
      if (others.length >= 2) multiples.push(row.priceCents / median(others.map((p) => p.cents)));
    }
    const high = multiples.filter((m) => m >= OTHER_CURRENCY_MULTIPLE).length;
    if (high < OTHER_CURRENCY_MIN || high * 2 < multiples.length) continue;
    refused.push({ store: r.store.key, multiple: Math.round(median(multiples) * 10) / 10 });
  }
  for (const { store, multiple } of refused) {
    const r = reads.find((x) => x.store.key === store)!;
    r.ok = false;
    r.error = `prices read ${multiple}x the other ${r.store.market} stores': another currency than ${storeCurrency(r.store)}?; kept the previous rows`;
    r.rows = [];
    console.warn(`  another currency? ${store}'s in-stock prices sit at ${multiple}x the other stores'; the read is refused`);
  }
  return refused;
}

// A store that hides a product it cannot sell by pricing it at "$999.99" or "$9,999.00" and leaving it available: the feed says
// in stock, the price is the platform's all-nines placeholder (measured 2026-11-16: 24 such in-stock rows on the live data, a
// A$9,999 Battle Partners box next to A$155 ones). A genuine ask of this size sits near the other stores', so the rule needs a
// median to disagree with, or a price no sealed product asks (US$9,999 and up).
const PLACEHOLDER_PRICES = new Set([99999, 999900, 999999, 9999900, 9999999]);
const PLACEHOLDER_MEDIAN_MULTIPLE = 3;

/**
 * Write an in-stock store row priced at an all-nines placeholder as sold out: the listing stays, it is no longer "in stock" and
 * can no longer be the market's high end or a count of stores that have it. Runs before dropLowOutliers so the medians the other
 * rules read no longer include it. Returns the rows it demoted.
 */
export function demotePlaceholderPrices(reads: StoreRead[]): number {
  const medians = inStockMedians(reads);
  let demoted = 0;
  for (const r of reads) {
    if (isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      if (!row.inStock || !PLACEHOLDER_PRICES.has(row.priceCents)) continue;
      const m = medians.get(`${r.store.market}|${row.identity.groupKey}`);
      if (m != null && row.priceCents <= m * PLACEHOLDER_MEDIAN_MULTIPLE) continue;
      if (m == null && row.priceCents < 999900) continue; // $999.99 alone: no market to judge it by
      row.inStock = false;
      demoted++;
      console.warn(`  placeholder price: ${r.store.key} "${row.title}" ${row.priceCents} written as sold out`);
    }
  }
  return demoted;
}

// The product pages opened per product and market: the cheapest rows in stock must each pass before they are believed.
const PAGE_CHECK_PER_GROUP = 4;
const PAGE_CHECK_MAX_PER_GROUP_TRIES = 10;
const PAGE_CHECK_WORKERS = 20;
const PAGE_CHECK_MAX_MISSES = 3; // pages in a row a store does not give before it is left alone for the rest of the run
const PAGE_CHECK_MAX_MS = 25 * 60_000;

/**
 * A store's feed says "available" for boxes its own page will not sell online (stock held for the shop counter, online ordering
 * switched off, sold out since). For every product and market, open the page of each of the cheapest in-stock store rows
 * (PAGE_CHECK_PER_GROUP that pass; a failing row is written as sold out and the next one is tried) and write the ones whose page says
 * otherwise as sold out (src/lib/page-stock-check.ts). A shop-wide notice ("online ordering unavailable") writes every row of that shop
 * as sold out. The cheapest row of every product comes first, so a run that meets its time limit has looked at every price that leads
 * a page. A Shopify page is opened as a shopper of the store's own country, as its feed is: opened from anywhere else, a shop that
 * does not post there says "Sold out" for everything.
 * Fails open: a page that cannot be read, a robots.txt that disallows it or an exhausted time budget leaves the row as the feed said.
 * A shop that answers 429, or gives no page three times running (a 403, a timeout), is not asked again in this run.
 */
export async function verifyCheapestPages(
  reads: StoreRead[],
  fetchPage: (url: string) => Promise<string | null> = async (u) => {
    const t = await getPage(u, "text");
    return typeof t === "string" ? t : null;
  },
  budgetMs = PAGE_CHECK_MAX_MS,
): Promise<{ checked: number; demoted: { store: string; title: string; reason: string }[]; closedShops: string[] }> {
  const started = Date.now();
  const demoted: { store: string; title: string; reason: string }[] = [];
  const closedShops = new Set<string>();
  const groups = new Map<string, { list: { read: StoreRead; row: ImportRow }[]; next: number; passed: number; tries: number }>();
  for (const r of reads) {
    if (!r.ok || isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      if (!row.inStock || !/^https?:/.test(row.url)) continue;
      const k = `${row.identity.groupKey}|${r.store.market}`;
      if (!groups.has(k)) groups.set(k, { list: [], next: 0, passed: 0, tries: 0 });
      groups.get(k)!.list.push({ read: r, row });
    }
  }
  for (const g of groups.values()) g.list.sort((a, b) => a.row.priceCents - b.row.priceCents);
  const turns = new Map<string, Promise<unknown>>();
  const misses = new Map<string, number>();
  let checked = 0;
  async function open(read: StoreRead, url: string): Promise<string | null> {
    const allowed = await robotsAllows(read.store.base);
    if (!allowed(new URL(url).pathname)) return null;
    const host = new URL(read.store.base).host;
    // One request at a time per store, REQUEST_DELAY_MS apart, however many groups run at once.
    const turn = (turns.get(host) ?? Promise.resolve()).then(async () => {
      if ((misses.get(host) ?? 0) >= PAGE_CHECK_MAX_MISSES || Date.now() - started > budgetMs) return null;
      checked++;
      let html: string | null = null; // no page: believe the feed
      try {
        html = await fetchPage(url);
      } catch (e) {
        if (e instanceof RateLimitedError) misses.set(host, PAGE_CHECK_MAX_MISSES);
      }
      misses.set(host, html == null ? (misses.get(host) ?? 0) + 1 : 0);
      return html;
    });
    turns.set(host, turn.then(() => sleep(REQUEST_DELAY_MS)));
    return turn;
  }
  // In the order of the products, not of the stores: neighbours in the queue then ask different shops and seldom wait for each other.
  const queue = [...groups.keys()].sort().map((k) => groups.get(k)!);
  for (const want of [1, PAGE_CHECK_PER_GROUP]) {
    await mapLimit(queue, PAGE_CHECK_WORKERS, async (g) => {
      while (g.passed < want && g.next < g.list.length && g.tries < PAGE_CHECK_MAX_PER_GROUP_TRIES && Date.now() - started <= budgetMs) {
        const { read, row } = g.list[g.next++];
        if (!row.inStock) continue; // a shop-wide notice already wrote it as sold out
        g.tries++;
        const country = read.store.platform === "shopify" ? feedCountry(read.store) : "";
        const address = new URL(row.url);
        if (country) address.searchParams.set("country", country);
        const html = await open(read, address.href);
        const v = html == null ? null : pageStockVerdict(html, row.url, country);
        if (!v || v.ok) {
          g.passed++;
          continue;
        }
        if (v.shopWide) {
          closedShops.add(read.store.key);
          for (const x of read.rows) x.inStock = false;
        } else row.inStock = false;
        demoted.push({ store: read.store.key, title: row.title, reason: v.reason });
        console.warn(`  page says not buyable online: ${read.store.key} "${row.title}" (${v.reason}); written as sold out`);
      }
    });
  }
  return { checked, demoted, closedShops: [...closedShops].sort() };
}

// The delivery check is weekly, so a quote older than this means the shop's cart gave none the last time it was asked.
const QUOTE_FRESH_MS = 10 * 86_400_000;

/** Whether the shop's own cart quoted delivery in the last weekly check (src/data/shipping-rates.json). */
function quotedDelivery(storeKey: string): boolean {
  const s = SHIPPING.stores[storeKey];
  return !!s && Date.now() - Date.parse(s.measuredAt) < QUOTE_FRESH_MS;
}

/**
 * Write every row of a shop a visitor cannot order from as sold out: one that takes no orders online, or hands every order over at the
 * counter. Its feed says "available" either way, so one page of each shop is opened (its cheapest in-stock product: these notices are
 * banners, on every page) and, for a Shopify shop whose cart quoted no delivery in the last weekly check, its shipping policy too. Only
 * the shop's own words count (src/lib/page-stock-check.ts): a cart that quotes nothing is no proof (PVP Shoppe's did not, and it ships).
 * robots.txt is obeyed and a page that cannot be read is believed. Runs before the price checks, so their medians leave these shops out.
 */
export async function demoteShopsThatPostNothing(
  reads: StoreRead[],
  fetchPage: (url: string) => Promise<string | null> = async (u) => {
    const t = await getPage(u, "text").catch(() => null);
    return typeof t === "string" ? t : null;
  },
  quoted: (storeKey: string) => boolean = quotedDelivery,
): Promise<{ store: string; why: string }[]> {
  const out: { store: string; why: string }[] = [];
  const ask = reads.filter((r) => r.ok && !isMarketplace(r.store) && r.rows.some((x) => x.inStock && /^https?:/.test(x.url)));
  await mapLimit(ask, 12, async (r) => {
    const allows = await robotsAllows(r.store.base);
    const open = async (url: string) => (allows(new URL(url).pathname) ? fetchPage(url).catch(() => null) : null);
    const row = r.rows.filter((x) => x.inStock && /^https?:/.test(x.url)).reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
    const page = await open(row.url);
    let why = page == null ? null : shopRefusal(page);
    if (!why && r.store.platform === "shopify" && !quoted(r.store.key)) {
      await sleep(REQUEST_DELAY_MS);
      const policy = await open(`${r.store.base}/policies/shipping-policy`);
      if (policy != null && policyPostsNothing(policy)) why = "its shipping policy says nothing is posted";
    }
    if (!why) return;
    for (const x of r.rows) x.inStock = false;
    out.push({ store: r.store.key, why });
    console.warn(`  cannot be ordered from: ${r.store.key} (${why}); its rows are written as sold out`);
  });
  return out.sort((a, b) => a.store.localeCompare(b.store));
}

/**
 * Write every row of a shop on RiftCompare's daily list of closed shops as sold out too (lib/closed-shops.ts). After our own check, which goes on
 * asking these shops itself: data/public/closed-shops.json stays what OUR reads of their pages found.
 */
export function demoteListedShops(reads: StoreRead[], closed: ReadonlyMap<string, string>): string[] {
  const out: string[] = [];
  for (const r of reads) {
    const says = closed.get(hostOf(r.store.base));
    if (says == null || isMarketplace(r.store) || !r.rows.some((x) => x.inStock)) continue;
    for (const x of r.rows) x.inStock = false;
    out.push(r.store.key);
    console.warn(`  on the daily list of closed shops: ${r.store.key} ("${says}"); its rows are written as sold out`);
  }
  return out;
}

/**
 * Drop a marketplace's (TCGplayer's) placeholder asks. tcgplayer.ts skips an
 * ask over three times TCGplayer's own market price, but most older products
 * have no market price, and their only seller may ask $188,888.88 for a
 * Burning Shadows booster box case. Two checks, both for marketplace rows only:
 *
 *   - Over MARKETPLACE_HIGH times the median of the STORES' asks for the same
 *     product in any market (converted roughly to US$), sold-out asks included
 *     — for such products they are often the only other asks there are.
 *     Needs two store asks.
 *   - A case over CASE_MAX_UNITS times the marketplace's own price for one of
 *     the set's units (a $19,998.95 Lost Origin booster bundle case against a
 *     $198.49 booster bundle), for cases no store lists.
 *
 *   - On a set that hasn't released yet, over PRE_RELEASE_MSRP_MULTIPLE times
 *     TPCi's US MSRP for the product (src/lib/rrp.ts), where one is published:
 *     TCGplayer's first sellers list a $59.99 Pokémon Center ETB at $449.99
 *     months before release, and that became the "from" price.
 *
 * Uses only this run's reads: on a partial run (--only) the first check sees
 * fewer store asks and simply applies less often.
 *
 * The price is refused, not the photo: it goes to the read's `photos`, as a product's no seller lists yet does.
 */
export function dropPlaceholderAsks(reads: StoreRead[], today = new Date()): number {
  const storeAsks = new Map<string, number[]>();
  for (const r of reads) {
    if (!r.ok || isMarketplace(r.store)) continue;
    for (const row of r.rows) {
      const k = row.identity.groupKey;
      (storeAsks.get(k) ?? storeAsks.set(k, []).get(k)!).push(roughUsdCents(row.priceCents, r.store.market));
    }
  }
  let dropped = 0;
  for (const r of reads) {
    if (!r.ok || !isMarketplace(r.store)) continue;
    const unit = new Map<string, number>();
    for (const row of r.rows) if (row.identity.set) unit.set(`${row.identity.set.code}|${row.identity.type}`, row.priceCents);
    r.rows = r.rows.filter((row) => {
      const usd = roughUsdCents(row.priceCents, r.store.market);
      const asks = storeAsks.get(row.identity.groupKey);
      const ref = asks && asks.length >= 2 ? median(asks) : null;
      const unitType = CASE_UNIT[row.identity.type];
      const unitPrice = unitType && row.identity.set ? unit.get(`${row.identity.set.code}|${unitType}`) : undefined;
      const msrp = row.identity.set && ageDays(row.identity.set.releaseDate, today) < 0 ? usMsrpCents(row.identity.type, row.identity.set.code) : null;
      const why =
        ref != null && usd > ref * MARKETPLACE_HIGH
          ? `vs stores' median ~US$${(ref / 100).toFixed(2)}`
          : unitPrice != null && row.priceCents > unitPrice * CASE_MAX_UNITS
            ? `vs ${(unitPrice / 100).toFixed(2)} for one ${unitType}`
            : msrp != null && row.priceCents > msrp * PRE_RELEASE_MSRP_MULTIPLE
              ? `vs US MSRP ${(msrp / 100).toFixed(2)} before release`
              : null;
      if (!why) return true;
      dropped++;
      if (row.imageUrl) (r.photos ??= []).push({ identity: row.identity, imageUrl: row.imageUrl });
      console.warn(`  placeholder ask dropped: ${r.store.key} "${row.title}" ${row.priceCents} ${why}`);
      return false;
    });
  }
  return dropped;
}

/** Has a read lost too many of the offers it had last time to be trusted? */
export function coverageDropped(rows: number, before: number, floor = COVERAGE_FLOOR, minRows = COVERAGE_MIN_ROWS): boolean {
  return before >= minRows && rows < before * floor;
}

/**
 * Reads that can't be trusted to replace a store's rows are turned into
 * failures, so the previous rows are kept (and age into "unknown") instead:
 *   - a feed cut off part-way: writing it would delete everything after the
 *     page that failed;
 *   - a read that looks complete but carries far fewer offers than last time
 *     (a store's main collection failed while a small side collection read).
 *
 * A marketplace stays failed until the old rows are pruned (OFFER_TTL_DAYS);
 * scripts/import.ts turns the job red well before that. A store's short read
 * is accepted when the run before failed the same way: a flaky read rarely
 * fails identically twelve hours apart, and a store that really did clear its
 * shelves (or whose page 2 always errors) shouldn't show "not checked
 * recently" for two weeks.
 */
export function distrustRead(
  r: Pick<StoreRead, "store" | "rows" | "partial">,
  had: number,
  lastError: string | null | undefined,
): { reason: string; accept: boolean } | null {
  const market = isMarketplace(r.store);
  const short = market
    ? coverageDropped(r.rows.length, had)
    : coverageDropped(r.rows.length, had, STORE_COVERAGE_FLOOR, STORE_COVERAGE_MIN_ROWS);
  const reason = r.partial ?? (short ? `${COVERAGE_ERROR} from ${had} to ${r.rows.length} offers` : null);
  if (!reason) return null;
  const kind = reason.startsWith(CUT_OFF_ERROR) ? CUT_OFF_ERROR : COVERAGE_ERROR;
  return { reason, accept: !market && !!lastError?.startsWith(kind) };
}

async function guardReads(reads: StoreRead[]): Promise<void> {
  const ok = reads.filter((r) => r.ok);
  if (!ok.length) return;
  const keys = ok.map((r) => r.store.key);
  const counts = await prisma.offer.groupBy({ by: ["store"], where: { store: { in: keys } }, _count: { _all: true } });
  const before = new Map(counts.map((c) => [c.store, c._count._all]));
  const lastError = new Map(
    (await prisma.storeStat.findMany({ where: { store: { in: keys } }, select: { store: true, lastError: true } })).map((s) => [s.store, s.lastError]),
  );
  for (const r of ok) {
    const verdict = distrustRead(r, before.get(r.store.key) ?? 0, lastError.get(r.store.key));
    if (!verdict) continue;
    if (verdict.accept) {
      console.log(`  ${r.store.key}: ${verdict.reason}, as last run; accepting the read`);
      r.error = verdict.reason; // still recorded on StoreStat, so it stays visible
      continue;
    }
    r.ok = false;
    r.error = `${verdict.reason}; kept the previous rows`;
    r.rows = [];
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

/**
 * Is a product's name wrong for the key it's filed under? Either the name
 * identifies to another key, or it doesn't identify at all any more (a name
 * taken from a listing the classifier now refuses: "3-Pack Blister MAX 1 PER
 * CUSTOMER", "Tins (Pair)").
 */
function misfiled(p: { name: string; groupKey: string }): boolean {
  const id = identify(p.name);
  return !isIdentity(id) || id.groupKey !== p.groupKey;
}

/**
 * A listing's identity across runs: its store and URL, hashed (the same hash
 * the database computes in previousOfferRefs, so the importer reads 16
 * characters per stored offer instead of its whole URL).
 */
export function offerRef(store: string, url: string): string {
  // The variant pick (lib/checkout-link.ts) is not part of a listing's identity.
  return createHash("md5").update(`${store} ${listingKeyUrl(url)}`).digest("hex").slice(0, 16);
}

/** Every stored offer's product, store and ref. The one whole-table read of Offer URLs, as hashes. */
async function previousOfferRefs(): Promise<{ productId: string; store: string; ref: string }[]> {
  return prisma.$queryRaw<{ productId: string; store: string; ref: string }[]>`
    SELECT "productId", "store", left(md5("store" || ' ' || regexp_replace("url", '[?]variant=[0-9]+$', '')), 16) AS "ref" FROM "Offer"`;
}

/**
 * Which of the products a listing sells today a stored offer of it is an offer of: the one it is filed under, or, when a rule has
 * renamed them all, the one whose key is most like it (the pack's old key goes to the pack's new one, not the box's).
 */
function keyOfOffer(filedUnder: string, keys: readonly string[]): string {
  if (keys.includes(filedUnder)) return filedUnder;
  const words = new Set(filedUnder.split(/[|-]/));
  const likeness = (key: string) => {
    const parts = key.split(/[|-]/);
    return parts.filter((w) => words.has(w)).length / (words.size + parts.length);
  };
  return keys.reduce((a, b) => (likeness(b) > likeness(a) ? b : a));
}

/** A product's move to another key; `over`, the smaller product that held it, whose page ends. */
export interface KeyMove {
  id: string;
  from: string;
  to: string;
  over?: string;
}

/**
 * Which existing products follow their listings to a new key. Pure, so it is
 * tested without a database (tests/importer.test.ts).
 *
 * A classifier change (or a store renaming its listings) can send a product's
 * listings to a key no product holds yet. Left alone, the importer would
 * create a new product for that key — a new page, often "<slug>-2" — and then
 * delete the old one once it has no offers, so its URL would 404. Instead the
 * product itself moves: same id, slug and page, new key.
 *
 * Keyed on the LISTINGS, not the product's name: a product moves to key K when
 * more than half of ALL its stored offers (store + URL, see offerRef) were
 * read this run and now identify to K, and no product holds K. Offers of
 * stores that failed this run count against a move, so a partial or unlucky
 * run moves nothing it can't see. One exception: a product that would be
 * left with no offers at all — every one of them is from a store read this
 * run (`readStores`, whose rows are all replaced) and none stayed on its key,
 * like a merged product splitting three ways ("First Partner Illustration
 * Collection" into Series 1, 2 and 3) — would be deleted, so it follows its
 * listings anyway: to the key its own name identifies to (`nameKey`) if any
 * went there ("Espathra 2-Pack Blister", holding three single-pack and two
 * 2-pack listings, keeps its page as the 2-pack), else to the key most went
 * to, or the next one that is free. When a bigger page has its name's key, it
 * ends and its address leads there: "FINAL FANTASY VII Limit Break", with 41
 * listings of that deck's page and 4 of its Game Edition, is not the Game
 * Edition's page.
 *
 * A listing can sell several products (rowsFromReads), all under one ref: each
 * stored offer of it votes for the one it is an offer of (keyOfOffer).
 *
 * When two pages turn out to be one product, the bigger one keeps it: a
 * product with no listing left on its own key takes the key of a holder with
 * fewer stored offers, and the holder's page goes (`over`: upsertProducts hands
 * its rows on and deletes it, and its address then redirects, lib/focus.ts).
 * Until 22 December 2026 the holder always stayed: Beyond Vault 33, with 160
 * listings, was kept off the right key by a page with two.
 *
 * Products are visited biggest first, repeatedly, so one can take a key another
 * move freed (a chain), and a free key is taken before a held one, whose holder
 * may be about to leave it; two products swapping keys block each other and
 * stay put. Returns the moves in the order they can be written without breaking
 * the unique groupKey.
 */
export function planMoves(
  existing: { id: string; groupKey: string; nameKey?: string | null }[],
  previous: { productId: string; store: string; ref: string }[],
  now: ReadonlyMap<string, readonly string[]>,
  readStores: Set<string>,
): KeyMove[] {
  const keyOf = new Map(existing.map((p) => [p.id, p.groupKey]));
  const total = new Map<string, number>();
  const kept = new Set<string>(); // products with an offer from a store not read this run
  const votes = new Map<string, Map<string, number>>();
  for (const o of previous) {
    total.set(o.productId, (total.get(o.productId) ?? 0) + 1);
    if (!readStores.has(o.store)) kept.add(o.productId);
    const keys = now.get(o.ref);
    if (!keys?.length) continue;
    const k = keyOfOffer(keyOf.get(o.productId) ?? "", keys);
    const v = votes.get(o.productId) ?? votes.set(o.productId, new Map()).get(o.productId)!;
    v.set(k, (v.get(k) ?? 0) + 1);
  }
  const size = (id: string) => total.get(id) ?? 0;
  // The products whose listings went elsewhere, biggest first, each with the keys it would take, best first.
  const movers: { id: string; from: string; to: string[]; emptied: boolean }[] = [];
  for (const p of [...existing].sort((x, y) => size(y.id) - size(x.id))) {
    const from = p.groupKey;
    const v = votes.get(p.id);
    // Where its listings went, most first; the name's key alone when orphaned.
    const ranked = [...(v ?? [])].filter(([k]) => k !== from).sort((x, y) => y[1] - x[1]);
    if (!v || !ranked.length) continue;
    let to: string[];
    if (!kept.has(p.id) && !v.has(from)) to = p.nameKey && p.nameKey !== from && v.has(p.nameKey) ? [p.nameKey] : ranked.map(([k]) => k);
    else if (ranked[0][1] * 2 > size(p.id)) to = [ranked[0][0]];
    else continue;
    movers.push({ id: p.id, from, to, emptied: !v.has(from) });
  }
  const holder = new Map(existing.map((p) => [p.groupKey, p.id]));
  const done = new Set<string>(); // moved, or its page taken
  const next = (takeOver: boolean): KeyMove | null => {
    for (const p of movers) {
      if (done.has(p.id)) continue;
      // A held key only from a smaller product, when nothing is left on this one's own, and never as half of a swap.
      const yields = (h: string) => p.emptied && size(h) < size(p.id) && !votes.get(h)?.has(p.from);
      const to = p.to.find((k) => !holder.has(k) || yields(holder.get(k)!));
      const over = to && holder.get(to);
      if (!to || (over && !takeOver)) continue;
      return { id: p.id, from: p.from, to, ...(over ? { over } : {}) };
    }
    return null;
  };
  const moves: KeyMove[] = [];
  // Ends: a product moves once, and one whose page was taken never does.
  for (let m = next(false) ?? next(true); m; m = next(false) ?? next(true)) {
    holder.delete(m.from);
    holder.set(m.to, m.id);
    done.add(m.id);
    if (m.over) done.add(m.over);
    moves.push(m);
  }
  return moves;
}

/**
 * The name a misfiled product takes: TCGplayer's (one clean catalogue name)
 * when it has a matching listing, else the name most of its listings give,
 * the earliest read on a tie.
 */
export function pickName(candidates: { name: string; marketplace: boolean }[]): string | null {
  const tcg = candidates.find((c) => c.marketplace);
  if (tcg) return tcg.name;
  const counts = new Map<string, number>();
  for (const c of candidates) counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
  let best: string | null = null;
  for (const [name, n] of counts) if (best === null || n > counts.get(best)!) best = name;
  return best;
}

interface ImageCandidate {
  url: string;
  marketplace: boolean;
  area: number; // pixels, 0 when unknown
  words: string[]; // the product's set slug and signature words, for filename matches
}

/**
 * Is this photo gone? A HEAD costs no bandwidth. Only an answer that says so
 * counts: 404/410, or a page that is not an image. A 403/405/429/5xx or a
 * timeout is "can't tell" and keeps the photo (a store that refuses HEAD must
 * not lose every photo, and get it back next run, forever).
 */
async function imageExists(url: string): Promise<boolean> {
  if (isTcgImage(url)) return tcgImageExists(url);
  try {
    const res = await fetch(url, { method: "HEAD", headers: SCRAPE_HEADERS, redirect: "follow", signal: AbortSignal.timeout(10_000) });
    if (res.status === 404 || res.status === 410) return false;
    if (res.ok) return (res.headers.get("content-type") ?? "").startsWith("image/");
    return true;
  } catch {
    return true;
  }
}

/** The words a product's photo filename might carry: its set's slug and its signature (the featured Pokémon). */
function imageWords(identity: SealedIdentity): string[] {
  const sig = identity.groupKey.split("|")[2] ?? "";
  return [...(identity.set?.slug.split("-") ?? []), ...sig.split("-")].filter((w) => w.length >= 4);
}

function filenameMentions(url: string, words: string[]): boolean {
  const file = slugify(decodeURIComponent(url.split("?")[0].split("/").pop() ?? ""));
  return words.some((w) => file.includes(w));
}

/**
 * A product's photo, best first: TCGplayer's catalogue photo (one clean shot
 * per product; the URL is built from the product id, so it is checked against
 * the CDN before use), then a store photo whose filename names the set or the
 * featured Pokémon (a photo of THIS product, not the store's generic set
 * banner), then the largest store photo, then any.
 */
export function rankImages(cands: ImageCandidate[]): string[] {
  const score = (c: ImageCandidate) => (c.marketplace ? 3 : filenameMentions(c.url, c.words) ? 2 : c.area > 0 ? 1 : 0);
  return [...new Map(cands.map((c) => [c.url, c])).values()]
    .sort((a, b) => score(b) - score(a) || b.area - a.area)
    .map((c) => c.url);
}

async function pickImage(cands: ImageCandidate[], exists: (url: string) => Promise<boolean> = imageExists): Promise<string | null> {
  for (const url of rankImages(cands)) {
    if (!isTcgImage(url)) return url; // store photos are HEAD-checked after the write (sweepImages)
    if (await exists(url)) return url;
  }
  return null;
}

/** Whose photo is it? The shop's own folder on Shopify's CDN, else the host and its first folder (other CDNs name the shop there). */
export function photoOwner(url: string): string {
  const shopify = /\/\/cdn\.shopify\.com\/s\/files\/((?:\d+\/){3}\d+)\//.exec(url);
  if (shopify) return shopify[1];
  const [, host = url, folder = ""] = /^(?:https?:)?\/\/(?:www\.)?([^/?]+)\/?([^/?]*)/i.exec(url) ?? [];
  return `${host.toLowerCase()}/${folder}`;
}

/**
 * The photo an existing page takes on a full run in place of the one it shows, or null to leave that one. `cands` are this run's
 * photos of the product.
 *   - No photo, or another product's (isBorrowedPhoto): the best there is (rankImages).
 *   - TCGplayer's: stays for good. A shop's gives way to TCGplayer's as soon as there is one.
 *   - A shop's photo follows its shop (2026-12-23). Shops open a pre-order with a stand-in, a blank white pack with the set's name on
 *     it, and put the real picture up when the maker shows the product. When the shop whose photo this is shows another one of this
 *     product now, and nobody shows the old one, the page takes the new one. It kept the first one for good before: Nauctis' two
 *     booster box cases still showed white boxes weeks after their shop had the real ones.
 *   - A shop that no longer lists the product leaves its photo behind, and that is fine while it loads. One its server says is gone
 *     (imageExists) makes way for the best there is.
 */
export async function nextPhoto(current: string | null, cands: ImageCandidate[], exists: (url: string) => Promise<boolean> = imageExists): Promise<string | null> {
  if (!current) return pickImage(cands, exists);
  if (isTcgImage(current)) return null;
  const tcg = await pickImage(cands.filter((c) => c.marketplace), exists);
  if (tcg) return tcg;
  const file = (url: string) => url.split("?")[0]; // Shopify writes the upload's time behind it
  if (cands.some((c) => file(c.url) === file(current))) return null;
  const own = cands.filter((c) => photoOwner(c.url) === photoOwner(current));
  if (own.length) return pickImage(own, exists);
  return (await exists(current)) ? null : pickImage(cands, exists);
}

/** TCGplayer's photos of this run (its listings', then its catalogue's), each with the key of the product it is of. */
export function tcgPhotoKeys(reads: StoreRead[]): Map<string, string> {
  const keys = new Map<string, string>();
  for (const r of reads) {
    if (!isMarketplace(r.store)) continue;
    for (const row of r.rows) if (isTcgImage(row.imageUrl)) keys.set(row.imageUrl!, row.identity.groupKey);
    for (const ph of r.photos ?? []) if (!keys.has(ph.imageUrl)) keys.set(ph.imageUrl, ph.identity.groupKey);
  }
  return keys;
}

/**
 * Is this page's photo TCGplayer's photo of a product that stands on another page? A page keeps a TCGplayer photo for good, also when
 * the title rules learn that it is of another product; and TCG Prices reads which product a page is by the id in that photo.
 */
export function isBorrowedPhoto(page: { groupKey: string; imageUrl: string | null }, photoKeys: ReadonlyMap<string, string>): boolean {
  const of = page.imageUrl ? photoKeys.get(page.imageUrl) : undefined;
  return of !== undefined && of !== page.groupKey;
}

/**
 * Create any products this run found for the first time. Returns groupKey →
 * product id, and how many products were renamed and given an image.
 *
 * First, products whose listings have moved to a new key follow them
 * (planMoves), a bigger page taking a smaller one's place when they are one
 * product. Then, on a full run:
 *   - a product whose own name no longer identifies to its key (a product is
 *     named after the listing that created it, and "Neo Discovery 2-Pack
 *     Blister" can't say which 2-pack it is once "[Unlimited Edition]"
 *     matters; "3PK Blister MAX 2 PER CUSTOMER" no longer identifies at all)
 *     takes the name of a listing that does (pickName); the slug stays;
 *   - a curated product (the Ultra-Premium Collections) takes its fixed name;
 *   - every other name is re-run through cleanName, which learns new store
 *     noise between runs ("[CRI - 3]", "(anglais)", "MAX 1 PER CUSTOMER");
 *   - a product with a store photo takes TCGplayer's instead when TCGplayer
 *     lists it, or its shop's new one when the shop has put up another
 *     (nextPhoto), a product with TCGplayer's photo of another
 *     page's product takes one of its own (isBorrowedPhoto), and every photo
 *     set this run is HEAD-checked (sweepImages), so a 404 is cleared and
 *     refilled next run.
 * Not on a partial (--only) run, which sees only some of the listings to
 * choose from. A product with no photo gets one on any run.
 */
async function upsertProducts(reads: StoreRead[], full: boolean): Promise<{ ids: Map<string, string>; renamed: number; imaged: number }> {
  const existing = await prisma.product.findMany({ select: { id: true, groupKey: true, slug: true, name: true, imageUrl: true } });
  const byKey = new Map(existing.map((p) => [p.groupKey, p]));
  const byId = new Map(existing.map((p) => [p.id, p]));
  const slugs = new Set(existing.map((p) => p.slug));
  const now = new Map<string, string[]>();
  const identityOf = new Map<string, SealedIdentity>();
  for (const r of reads)
    for (const row of r.rows) {
      const ref = offerRef(r.store.key, row.url);
      (now.get(ref) ?? now.set(ref, []).get(ref)!).push(row.identity.groupKey);
      if (!identityOf.has(row.identity.groupKey)) identityOf.set(row.identity.groupKey, row.identity);
    }
  const nameKeys = existing.map((p) => {
    const id = identify(p.name);
    return { id: p.id, groupKey: p.groupKey, nameKey: isIdentity(id) ? id.groupKey : null };
  });
  const moved = planMoves(nameKeys, await previousOfferRefs(), now, new Set(reads.map((r) => r.store.key)));
  for (const m of moved) {
    const p = byId.get(m.id)!;
    byKey.delete(m.from);
    p.groupKey = m.to;
    byKey.set(m.to, p);
  }
  const fresh = new Map<string, { identity: SealedIdentity; images: ImageCandidate[] }>();
  const images = new Map<string, ImageCandidate[]>(); // existing product id → this run's photos of it
  const names = new Map<string, { name: string; marketplace: boolean }[]>();
  for (const r of reads)
    for (const row of r.rows) {
      const k = row.identity.groupKey;
      const have = byKey.get(k);
      const cand: ImageCandidate | null = row.imageUrl ? { url: row.imageUrl, marketplace: isMarketplace(r.store), area: row.imageArea ?? 0, words: imageWords(row.identity) } : null;
      if (have) {
        if (cand) (images.get(have.id) ?? images.set(have.id, []).get(have.id)!).push(cand);
        if (full && misfiled(have) && !misfiled({ name: row.identity.name, groupKey: k })) {
          (names.get(have.id) ?? names.set(have.id, []).get(have.id)!).push({ name: row.identity.name, marketplace: isMarketplace(r.store) });
        }
        continue;
      }
      const f = fresh.get(k) ?? fresh.set(k, { identity: row.identity, images: [] }).get(k)!;
      if (cand) f.images.push(cand);
    }
  // TCGplayer's catalogue photo of a product no seller lists there at a real price: a candidate for an EXISTING product only (no
  // product is created without a listing), ranked like any TCGplayer photo, so on a full run it replaces a store's photo.
  for (const r of reads)
    for (const ph of r.photos ?? []) {
      const have = byKey.get(ph.identity.groupKey);
      if (!have) continue;
      (images.get(have.id) ?? images.set(have.id, []).get(have.id)!).push({ url: ph.imageUrl, marketplace: true, area: 0, words: imageWords(ph.identity) });
    }
  // Moves first, in planMoves' order: an old key a moved product frees may be
  // taken by another move, or be about to be created.
  for (const m of moved) {
    const identity = identityOf.get(m.to)!;
    const move = prisma.product.update({
      where: { id: m.id },
      data: { groupKey: m.to, productType: identity.typeLabel, setCode: identity.set?.code ?? null },
    });
    if (!m.over) {
      await move;
      continue;
    }
    // The smaller page of the same product ends. Its rows of shops that weren't read this run go to the bigger one (writeOffers
    // rewrites every other shop's), but for the shops that have one there already.
    const own = await prisma.offer.findMany({ where: { productId: m.id }, select: { store: true } });
    await prisma.$transaction([
      prisma.offer.updateMany({ where: { productId: m.over, store: { notIn: own.map((o) => o.store) } }, data: { productId: m.id } }),
      prisma.product.delete({ where: { id: m.over } }),
      move,
    ]);
  }
  // Photos: a product with none gets the best on offer; on a full run one with
  // a store photo moves to TCGplayer's or follows its shop (nextPhoto), and one
  // with the photo of another page's product (isBorrowedPhoto) gets its own.
  const image = new Map<string, string>();
  const photoKeys = tcgPhotoKeys(reads);
  await mapLimit([...images], 4, async ([id, cands]) => {
    const page = byId.get(id)!;
    const current = full && isBorrowedPhoto(page, photoKeys) ? null : page.imageUrl;
    if (current && !full) return;
    const url = await nextPhoto(current, cands);
    if (url && url !== current) image.set(id, url);
  });
  const freshImage = new Map<string, string | null>();
  await mapLimit([...fresh], 4, async ([k, f]) => void freshImage.set(k, await pickImage(f.images)));
  const data = [...fresh.values()].map(({ identity }) => {
    let slug = identity.slugBase || "product";
    for (let n = 2; slugs.has(slug); n++) slug = `${identity.slugBase}-${n}`;
    slugs.add(slug);
    return {
      groupKey: identity.groupKey,
      slug,
      name: identity.name,
      productType: identity.typeLabel,
      setCode: identity.set?.code ?? null,
      imageUrl: freshImage.get(identity.groupKey) ?? null,
    };
  });
  if (data.length) await prisma.product.createMany({ data, skipDuplicates: true });
  for (const [id, imageUrl] of image) await prisma.product.update({ where: { id }, data: { imageUrl } });
  // Names: a misfiled product takes a listing's name; a curated key its fixed
  // name; every other name is re-cleaned.
  let renamed = 0;
  if (full) {
    const ended = new Set(moved.map((m) => m.over));
    for (const p of existing) {
      if (ended.has(p.id)) continue;
      const fixed = canonicalName(p.groupKey);
      const picked = names.has(p.id) ? pickName(names.get(p.id)!) : null;
      const name = fixed ?? picked ?? cleanName(p.name);
      if (!name || name === p.name) continue;
      await prisma.product.update({ where: { id: p.id }, data: { name } });
      renamed++;
    }
  }
  await sweepImages([...image.values(), ...[...freshImage.values()].filter((u): u is string => !!u)]);
  const all = await prisma.product.findMany({ select: { id: true, groupKey: true } });
  const ends = moved.filter((m) => m.over).length;
  console.log(`products: ${data.length} new, ${moved.length} moved to a new key${ends ? ` (${ends} of them to a smaller page's, which ends)` : ""}, ${renamed} renamed, ${image.size + [...freshImage.values()].filter(Boolean).length} given an image, ${all.length} total`);
  return { ids: new Map(all.map((p) => [p.groupKey, p.id])), renamed, imaged: image.size };
}

/**
 * HEAD every photo set this run and clear the ones that aren't there (a store
 * that renamed its files, a CDN that answers 404): a product with no photo is
 * refilled from its listings on the next run, one with a dead photo is not.
 * TCGplayer's were checked before they were chosen.
 */
async function sweepImages(urls: string[]): Promise<void> {
  const dead: string[] = [];
  const deadline = Date.now() + IMAGE_SWEEP_MAX_MS; // photos past it keep unchecked (the sweep is a courtesy, not a gate)
  await mapLimit([...new Set(urls.filter((u) => !isTcgImage(u)))], 4, async (url) => {
    if (Date.now() > deadline) return;
    if (!(await imageExists(url))) dead.push(url);
  });
  if (!dead.length) return;
  const cleared = await prisma.product.updateMany({ where: { imageUrl: { in: dead } }, data: { imageUrl: null } });
  console.log(`images: ${cleared.count} cleared (HEAD failed), refilled next run`);
}

/**
 * The rows a store's read replaces its stored rows with, or null when the read failed: a failed read writes NOTHING, so its old rows
 * keep their old lastSeen and age into "unknown" (sealed-offers.ts) instead of looking freshly checked (Reddit feedback, 2026-12-21:
 * "a failed refresh must never advance the successful check time"). Pure; tests/importer.test.ts.
 */
export function offerRowsForRead(r: Pick<StoreRead, "ok" | "store" | "rows">, ids: ReadonlyMap<string, string>, now: Date) {
  if (!r.ok) return null;
  return r.rows.map((row) => ({
    productId: ids.get(row.identity.groupKey)!,
    store: r.store.key,
    market: r.store.market,
    title: row.title.slice(0, 300),
    url: row.url,
    priceCents: row.priceCents,
    inStock: row.inStock,
    imageUrl: row.imageUrl,
    quantity: row.quantity ?? null,
    lastSeen: now,
  }));
}

async function writeOffers(reads: StoreRead[], ids: Map<string, string>, now: Date): Promise<number> {
  let written = 0;
  for (const r of reads) {
    const data = offerRowsForRead(r, ids, now);
    if (!data) continue;
    await prisma.$transaction([
      prisma.offer.deleteMany({ where: { store: r.store.key } }),
      prisma.offer.createMany({ data }),
    ]);
    written += data.length;
  }
  // Stores that left the registry, and rows no successful read has confirmed in
  // weeks. SOURCES, not STORES: TCGplayer is not a store but its rows stay.
  const registered = SOURCES.filter((s) => !DENIED.has(s.key)).map((s) => s.key);
  const gone = await prisma.offer.deleteMany({
    where: { OR: [{ store: { notIn: registered } }, { lastSeen: { lt: new Date(now.getTime() - OFFER_TTL_DAYS * 86400_000) } }] },
  });
  if (gone.count) console.log(`offers: pruned ${gone.count} stale or orphaned`);
  // A product no store has listed for OFFER_TTL_DAYS: its page would only say
  // "not listed anywhere". It comes back (same slug) if a store lists it again.
  // Also clears products a classifier change re-keyed whose listings didn't
  // mostly go to one free key (planMoves moves those instead).
  const dead = await prisma.product.deleteMany({ where: { offers: { none: {} } } });
  if (dead.count) console.log(`products: removed ${dead.count} no store lists`);
  return written;
}

/**
 * One product × market summary from its offers. The store counts are
 * independent stores only ("N stores" never counts a marketplace); a
 * marketplace's open offer sets marketplaceOpen instead. The "from" price is
 * the cheapest open offer of any kind, as on the product page. A dormant
 * store's rows (see dormantStores) don't count as "listed". The median is of
 * the OPEN independent-store prices, null under two.
 */
export function productStat(
  list: StatOffer[],
  now: number,
  dormant: ReadonlySet<string> = new Set(),
): { lowestPriceCents: number | null; inStockStores: number; listedStores: number; marketplaceOpen: boolean; medianOpenCents: number | null } {
  const fromMarketplace = (o: StatOffer) => {
    const s = STORE_BY_KEY.get(o.store);
    return !!s && isMarketplace(s);
  };
  const open = list.filter((o) => offerStock(o, now) === "open");
  const openStores = open.filter((o) => !fromMarketplace(o));
  return {
    lowestPriceCents: headlineOffer(list, now)?.priceCents ?? null,
    inStockStores: new Set(openStores.map((o) => o.store)).size,
    listedStores: new Set(list.filter((o) => !fromMarketplace(o) && !dormant.has(o.store)).map((o) => o.store)).size,
    marketplaceOpen: open.some(fromMarketplace),
    medianOpenCents: openStores.length >= 2 ? Math.round(median(openStores.map((o) => o.priceCents))) : null,
  };
}

type StatOffer = { store: string; priceCents: number; inStock: boolean; lastSeen: Date };

/** Every store's stored listings and how many are in stock. One groupBy over Offer. */
async function storeCounts(): Promise<Map<string, { listed: number; inStock: number }>> {
  const counts = await prisma.offer.groupBy({ by: ["store", "inStock"], _count: { _all: true } });
  const out = new Map<string, { listed: number; inStock: number }>();
  for (const c of counts) {
    const s = out.get(c.store) ?? out.set(c.store, { listed: 0, inStock: 0 }).get(c.store)!;
    s.listed += c._count._all;
    if (c.inStock) s.inStock += c._count._all;
  }
  return out;
}

/** Stores with DORMANT_MIN_LISTED or more listings and none in stock: they list, but don't sell. */
export function dormantStores(counts: ReadonlyMap<string, { listed: number; inStock: number }>): Set<string> {
  const out = new Set<string>();
  for (const [store, c] of counts) {
    const s = STORE_BY_KEY.get(store);
    if (s && !isMarketplace(s) && c.listed >= DORMANT_MIN_LISTED && c.inStock === 0) out.add(store);
  }
  return out;
}

/** Recompute every product's per-market summary from the stored offers. */
export async function recomputeStats(now = new Date(), dormant: ReadonlySet<string> = new Set()): Promise<number> {
  const offers = await prisma.offer.findMany({
    select: { productId: true, market: true, store: true, priceCents: true, inStock: true, lastSeen: true },
  });
  const groups = new Map<string, typeof offers>();
  for (const o of offers) {
    const k = `${o.productId}|${o.market}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(o);
  }
  const data = [...groups.entries()].map(([k, list]) => {
    const [productId, market] = k.split("|");
    return { productId, market, ...productStat(list, now.getTime(), dormant) };
  });
  await prisma.$transaction([prisma.productStat.deleteMany({}), prisma.productStat.createMany({ data })]);
  return data.length;
}

async function writeStoreStats(reads: StoreRead[], now: Date, counts: ReadonlyMap<string, { listed: number; inStock: number }>, dormant: ReadonlySet<string>): Promise<void> {
  for (const r of reads) {
    const data = {
      market: r.store.market,
      listed: counts.get(r.store.key)?.listed ?? 0,
      inStock: counts.get(r.store.key)?.inStock ?? 0,
      dormant: dormant.has(r.store.key),
      lastError: r.error,
      ...(r.ok ? { lastOkAt: now } : {}),
    };
    await prisma.storeStat.upsert({ where: { store: r.store.key }, create: { store: r.store.key, ...data }, update: data });
  }
  // Stores not read this run can still turn dormant (or stop being) as their
  // rows age out or the flag's threshold changes.
  await prisma.storeStat.updateMany({ where: { store: { in: [...dormant] }, dormant: false }, data: { dormant: true } });
  await prisma.storeStat.updateMany({ where: { store: { notIn: [...dormant] }, dormant: true }, data: { dormant: false } });
  await prisma.storeStat.deleteMany({ where: { store: { notIn: SOURCES.filter((s) => !DENIED.has(s.key)).map((s) => s.key) } } });
}

export interface ImportSummary {
  stores: number; // independent stores read — "N stores" means these, never a marketplace
  ok: number;
  // lastOkAt: its last successful read, this run's or an earlier one's.
  marketplaces: { key: string; name: string; market: string; ok: boolean; offers: number; error: string | null; lastOkAt: Date | null }[];
  failed: { key: string; market: string; error: string }[]; // stores and marketplaces
  offers: number;
  outliers: number; // store rows dropped as far below the market (dropLowOutliers)
  highOutliers: number; // …and far above it (dropHighOutliers)
  closedShops: { store: string; why: string }[]; // shops a visitor cannot order from (demoteShopsThatPostNothing)
  suspectStores: { store: string; low: number }[]; // stores whose rows were written as sold out (demoteSuspectStores)
  placeholderPrices: number; // in-stock rows at an all-nines placeholder price written as sold out (demotePlaceholderPrices)
  pageCheck: { checked: number; demoted: { store: string; title: string; reason: string }[]; closedShops: string[] } | null; // verifyCheapestPages
  placeholders: number; // marketplace placeholder asks dropped
  dormant: string[]; // store keys (dormantStores)
  renamed: number; // products renamed on a full run
  stats: number;
  // Per market for the stores; a marketplace gets its own row ("US · TCGplayer").
  byMarket: Record<string, { stores: number; ok: number; offers: number; inStock: number }>;
  /** Pre-order titles that named no known set (noteUnknownPreorder). */
  unknownPreorders: PreorderTitle[];
  minutes: number;
}

/**
 * What a run reads: every source (the stores and TCGplayer), or those whose
 * key or market is in `only` ("tcgplayer" and "US" both include TCGplayer).
 * Marketplaces first: TCGplayer is one long read (~60 pages, one a second),
 * so it runs alongside the stores instead of after them.
 */
// Stores on the shared scam denylist (TCGEmpire scam sweep, owner 2026-11-16): set at the start of a run, skipped, and
// their offers pruned (they are left out of `registered`). Best-effort: a failed fetch denies nothing.
let DENIED = new Set<string>();

export function sourcesFor(only?: string[]): StoreConfig[] {
  const live = SOURCES.filter((s) => !DENIED.has(s.key));
  const picked = only?.length ? live.filter((s) => only.includes(s.key) || only.includes(s.market)) : live;
  return [...picked.filter(isMarketplace), ...picked.filter((s) => !isMarketplace(s))];
}

export async function runImport(opts: { only?: string[]; concurrency?: number } = {}): Promise<ImportSummary> {
  const t0 = Date.now();
  const now = new Date();
  UNKNOWN_PREORDERS = [];
  const deny = await loadDenylist();
  DENIED = new Set(SOURCES.filter((s) => deny.has(hostOf(s.base))).map((s) => s.key));
  if (DENIED.size) console.log(`shared scam denylist: skipping ${[...DENIED].join(", ")}`);
  const sources = sourcesFor(opts.only);
  const nStores = sources.filter((s) => !isMarketplace(s)).length;
  console.log(`reading ${nStores} stores${sources.length > nStores ? ` and ${sources.length - nStores} marketplace` : ""}…`);
  let done = 0;
  const reads = await mapLimit(sources, opts.concurrency ?? 3, async (s) => {
    const r = await readStore(s);
    done++;
    const inStock = r.rows.filter((x) => x.inStock).length;
    console.log(
      `[${done}/${sources.length}] ${s.market} ${s.key}: ` +
        (r.ok ? `${r.rows.length} sealed (${inStock} in stock) from ${r.products} products` : `FAILED — ${r.error}`) +
        `${r.partial ? ` [${r.partial}]` : ""}` +
        `${r.rediscovered ? " [rediscovered collections]" : ""} · ${(r.ms / 1000).toFixed(0)}s`,
    );
    return r;
  });

  const leftOut = new Map<string, number>();
  for (const r of reads) for (const [why, n] of Object.entries(r.optionsLeftOut ?? {})) leftOut.set(why, (leftOut.get(why) ?? 0) + n);
  const placed = leftOut.get("placed") ?? 0;
  leftOut.delete("placed");
  if (leftOut.size) console.log(`options left out of the prices: ${[...leftOut].sort((a, b) => b[1] - a[1]).map(([why, n]) => `${n} ${why}`).join(", ")}; ${placed} of them priced as the product they are`);

  const cheap = admitUnderFloor(reads, reads.find((r) => r.market)?.market ?? (await lastMarketPrices()));
  if (cheap.length) {
    console.log(`${cheap.length} listings of ${new Set(cheap.map((c) => c.row.identity.groupKey)).size} products that sell under their type's floor are shown at their own price`);
    console.log("::group::each of them");
    for (const { store, row } of cheap) console.log(`  ${row.identity.groupKey} | ${store.market} ${store.key} | ${row.priceCents}${row.inStock ? "" : " sold out"} | ${row.title}`);
    console.log("::endgroup::");
  }
  for (const line of floorReport(reads)) console.log(line);

  refuseOtherCurrency(reads);
  const asBoxes = boxesTitledAsPacks(reads);
  if (asBoxes) console.log(`${asBoxes} listings titled as one booster are priced as the box, and read as it`);
  const closedShops = process.env.SKIP_PAGE_CHECK === "1" ? [] : await demoteShopsThatPostNothing(reads);
  demoteListedShops(reads, await closedHosts());
  const suspectStores = demoteSuspectStores(reads);
  const placeholderPrices = demotePlaceholderPrices(reads);
  const pageCheck = process.env.SKIP_PAGE_CHECK === "1" ? null : await verifyCheapestPages(reads);
  if (pageCheck) console.log(`page check: ${pageCheck.checked} product pages opened, ${pageCheck.demoted.length} written as sold out`);
  for (const store of pageCheck?.closedShops ?? []) if (!closedShops.some((c) => c.store === store)) closedShops.push({ store, why: "takes no orders online, or posts none" });
  const outliers = dropLowOutliers(reads);
  const highOutliers = dropHighOutliers(reads, now);
  const placeholders = dropPlaceholderAsks(reads, now);
  await guardReads(reads);
  const { ids, renamed } = await upsertProducts(
    reads.filter((r) => r.ok),
    !opts.only?.length,
  );
  const offers = await writeOffers(reads, ids, now);
  const counts = await storeCounts();
  const dormant = dormantStores(counts);
  if (dormant.size) console.log(`stores: ${dormant.size} dormant (${DORMANT_MIN_LISTED}+ listings, none in stock): ${[...dormant].sort().join(", ")}`);
  const stats = await recomputeStats(now, dormant);
  await writeStoreStats(reads, now, counts, dormant);

  const byMarket: ImportSummary["byMarket"] = {};
  for (const r of reads) {
    const key = isMarketplace(r.store) ? `${r.store.market} · ${r.store.name}` : r.store.market;
    const m = (byMarket[key] ??= { stores: 0, ok: 0, offers: 0, inStock: 0 });
    m.stores++;
    if (r.ok) {
      m.ok++;
      m.offers += r.rows.length;
      m.inStock += r.rows.filter((x) => x.inStock).length;
    }
  }
  const storeReads = reads.filter((r) => !isMarketplace(r.store));
  const marketReads = reads.filter((r) => isMarketplace(r.store));
  const lastOk = new Map(
    (await prisma.storeStat.findMany({ where: { store: { in: marketReads.map((r) => r.store.key) } }, select: { store: true, lastOkAt: true } })).map((s) => [s.store, s.lastOkAt]),
  );
  return {
    stores: storeReads.length,
    ok: storeReads.filter((r) => r.ok).length,
    marketplaces: marketReads.map((r) => ({
      key: r.store.key,
      name: r.store.name,
      market: r.store.market,
      ok: r.ok,
      offers: r.rows.length,
      error: r.error,
      lastOkAt: lastOk.get(r.store.key) ?? null,
    })),
    failed: reads.filter((r) => !r.ok).map((r) => ({ key: r.store.key, market: r.store.market, error: r.error ?? "?" })),
    offers,
    outliers,
    highOutliers,
    closedShops,
    suspectStores,
    placeholderPrices,
    pageCheck,
    placeholders,
    dormant: [...dormant].sort(),
    renamed,
    stats,
    byMarket,
    unknownPreorders: [...UNKNOWN_PREORDERS],
    minutes: (Date.now() - t0) / 60000,
  };
}
