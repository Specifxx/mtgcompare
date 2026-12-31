// Request-path reads. Every query here is scoped to one region, product, set or
// store and selects only the columns a page renders (src/lib/db.ts, rules 1–2).
// Pages that call these are ISR-cached and re-rendered once per import.
import { casesFirst } from "./case-first";
import { prisma } from "./db";
import { orderSealed } from "./sealed-rank";
import { SET_BY_CODE, SETS } from "./sets";
import { typeRank } from "./sealed-title";
import { rankOffers } from "./sealed-offers";
import { cheaperDeliveryFirst } from "./shipping";
import { isMarketplace, STORE_BY_KEY, storeHost, TCGPLAYER } from "./stores";
import { cardOpen } from "./compact";
import type { Market } from "./regions";
import { publicRowsBy } from "./public-data/store";
import { routeRaw } from "./public-data/route";
import { HOME_DEMAND, rankCards } from "./home-demand";
import { CLICK_WEIGHT, demandOf, rankItems, type RankFacts } from "./home-rank";
import { readTop } from "./cards";
import type { SetPhoto } from "./preorder-og";
import { mixSingles, ownSetFirst, pickSingles, SINGLE_POOL, singleImage, singleUrl, type SingleCard } from "./ad-singles";

export interface ProductCardData {
  /** The product's id (the price-alert key), when the loader selected it (cardSelect does). */
  id?: string;
  slug: string;
  name: string;
  productType: string;
  setCode: string | null;
  imageUrl: string | null;
  lowestPriceCents: number | null; // cheapest open offer, a marketplace's included
  inStockStores: number; // independent stores only
  listedStores: number; // independent stores only
  marketplaceOpen: boolean; // TCGplayer (US) has it: buyable even with no store in stock
  // Median of the OPEN independent-store prices (null under two stores): a
  // cross-store fact about now, so a card can say "18% below the median".
  medianOpenCents: number | null;
  releaseDate: string | null;
}

// The columns a product card renders, as a Prisma select (cardSelect) and the row it returns (CardRow), and the mapper to
// ProductCardData (toCard). Exported so a page's own loader (a new file importing prisma, src/lib/db.ts rules) selects
// exactly what a card shows and maps it the same way; a $queryRaw loader returns the same names and nests `product` itself.
export const cardSelect = {
  lowestPriceCents: true,
  inStockStores: true,
  listedStores: true,
  marketplaceOpen: true,
  medianOpenCents: true,
  product: { select: { id: true, slug: true, name: true, productType: true, setCode: true, imageUrl: true } },
} as const;

export type CardRow = {
  lowestPriceCents: number | null;
  inStockStores: number;
  listedStores: number;
  marketplaceOpen: boolean;
  medianOpenCents: number | null;
  product: { id?: string; slug: string; name: string; productType: string; setCode: string | null; imageUrl: string | null };
};

export function toCard(r: CardRow): ProductCardData {
  return {
    ...r.product,
    lowestPriceCents: r.lowestPriceCents,
    inStockStores: r.inStockStores,
    listedStores: r.listedStores,
    marketplaceOpen: r.marketplaceOpen,
    medianOpenCents: r.medianOpenCents,
    releaseDate: r.product.setCode ? SET_BY_CODE.get(r.product.setCode)?.releaseDate ?? null : null,
  };
}

/** In stock first (cheapest first), then sold out by type and name. */
export function sortCards(cards: ProductCardData[]): ProductCardData[] {
  return [...cards].sort((a, b) => {
    const ai = cardOpen(a) ? 0 : 1;
    const bi = cardOpen(b) ? 0 : 1;
    if (ai !== bi) return ai - bi;
    if (ai === 0) return (a.lowestPriceCents ?? 0) - (b.lowestPriceCents ?? 0);
    return typeRank(a.productType) - typeRank(b.productType) || a.name.localeCompare(b.name);
  });
}

// Buyable now: a store has it in stock, or TCGplayer does (ProductStat's
// store counts never include TCGplayer; marketplaceOpen says it has it).
export const OPEN = { OR: [{ inStockStores: { gt: 0 } }, { marketplaceOpen: true }] };

// A ProductStat row exists only for a product something in that market lists
// (a store or TCGplayer), so "listed in the region" needs no filter of its own:
// listedStores is 0 for a product only TCGplayer lists.

/**
 * Worth a page in the index / a tile on the browse page: something you can buy
 * now (at a store or on TCGplayer), or something at least two stores carry (so
 * there's a comparison to make). A one-store, sold-out listing still has a
 * product page, reachable from its set and store — just not in the browse grid
 * or sitemap.
 */
export const COMPARABLE = { OR: [...OPEN.OR, { listedStores: { gte: 2 } }] };

/** The browse page's data set: every comparable product in the market. */
export async function marketProducts(market: Market): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({ where: { market, ...COMPARABLE }, select: cardSelect });
  return rows.map(toCard);
}

/**
 * How many products marketProducts() would return: one COUNT. The browse pages
 * past page 1 check their number against it first, so /us/sealed/page/9999
 * costs a count, not a read of the whole market.
 */
export async function marketProductCount(market: Market): Promise<number> {
  return prisma.productStat.count({ where: { market, ...COMPARABLE } });
}

export async function productsByType(market: Market, typeLabel: string): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, product: { productType: typeLabel } },
    select: cardSelect,
  });
  return sortCards(rows.map(toCard));
}

export async function productsBySet(market: Market, setCode: string): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, product: { setCode } },
    select: cardSelect,
  });
  return rows.map(toCard).sort((a, b) => typeRank(a.productType) - typeRank(b.productType) || a.name.localeCompare(b.name));
}

/** The cheapest in-stock products of some types — for the region home page rails. */
export async function cheapestInStock(market: Market, typeLabels: string[], take: number): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, ...OPEN, product: { productType: { in: typeLabels } } },
    orderBy: { lowestPriceCents: "asc" },
    take: take * 4,
    select: cardSelect,
  });
  // Favour recent sets: an old set's box is rarely the cheapest thing anyone wants.
  return rows
    .map(toCard)
    .sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || (a.lowestPriceCents ?? 0) - (b.lowestPriceCents ?? 0))
    .slice(0, take);
}

// The product types a buyer prices a set by, and the home page's "latest sets" cards show.
export const HEADLINE_TYPES = ["Play Booster Box", "Collector Booster Box", "Bundle"];

/** The sets not out yet: a pre-order is never "in stock". */
export const upcomingCodes = (today: string) => SETS.filter((s) => s.releaseDate > today).map((s) => s.code);

/** The market's in-stock products of one type, the most wanted eight: a rail of the region home, and the box its first line prices (home-line.ts). */
export async function wantedOfType(market: Market, type: string, today = new Date().toISOString().slice(0, 10), take = 150): Promise<ProductCardData[]> {
  const newestFirst = (a: ProductCardData, b: ProductCardData) =>
    (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || (a.lowestPriceCents ?? 0) - (b.lowestPriceCents ?? 0);
  return rankCards(
    (
      await prisma.productStat.findMany({
        where: { market, ...OPEN, product: { productType: type, OR: [{ setCode: null }, { setCode: { notIn: upcomingCodes(today) } }] } },
        take,
        select: cardSelect,
      })
    )
      .map(toCard)
      .sort(newestFirst),
    // Most likely to earn first (owner, 2026-11-18; lib/home-rank.ts): demand × value, newest first among equals.
    { today },
  ).slice(0, 8);
}

/**
 * The region home page's rails, from small targeted reads: in-stock booster
 * boxes and Collector boxes (newest sets first), open pre-orders, and the headline
 * products of the newest sets the region stocks.
 */
export async function homeRails(market: Market, today = new Date().toISOString().slice(0, 10)) {
  const upcoming = upcomingCodes(today);
  const recentCodes = SETS.slice(0, 12).map((s) => s.code);
  const inStockOfType = (type: string, take?: number) => wantedOfType(market, type, today, take);
  const [boxes, etbs, playCases, collectorCases, playPacks, collectorPacks, setPacks, draftPacks, decks, secretLairs, preorders, latest] = await Promise.all([
    inStockOfType("Play Booster Box"),
    inStockOfType("Collector Booster Box"),
    // Cases (owner, 2026-12-18: "cases are important"): only for the "Boxes and cases" tab below.
    inStockOfType("Play Booster Box Case"),
    inStockOfType("Collector Booster Box Case"),
    inStockOfType("Play Booster Pack"),
    inStockOfType("Collector Booster Pack"),
    inStockOfType("Set Booster Pack"),
    inStockOfType("Draft Booster Pack"),
    // Commander decks and Secret Lair drops (merch, 2026-11-23): only for the "Most popular" pool, never a tab of their own. Secret
    // Lair has ~770 products, so it reads a wider window before the demand ranking picks its eight.
    inStockOfType("Commander Deck"),
    inStockOfType("Secret Lair Drop", 400),
    upcoming.length
      ? prisma.productStat.findMany({ where: { market, ...OPEN, product: { setCode: { in: upcoming } } }, take: 60, select: cardSelect })
      : Promise.resolve([]),
    prisma.productStat.findMany({
      where: { market, product: { setCode: { in: recentCodes }, productType: { in: HEADLINE_TYPES } } },
      select: cardSelect,
    }),
  ]);
  const bySet = new Map<string, ProductCardData[]>();
  for (const p of latest.map(toCard)) (bySet.get(p.setCode!) ?? bySet.set(p.setCode!, []).get(p.setCode!)!).push(p);
  // Single booster packs (owner, 2026-11-17: the front page sold only boxes): the kinds taking turns, newest set first in each, at most
  // eight, so Play and Collector packs both show. The price on a pack is the pack's own.
  const packs: ProductCardData[] = [];
  const lists = [playPacks, collectorPacks, setPacks, draftPacks];
  for (let i = 0; packs.length < 8 && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && packs.length < 8) packs.push(l[i]);
  return { boxes, etbs, boxesAndCases: boxesAndCases([...playCases, ...boxes, ...collectorCases, ...etbs]), packs, decks, secretLairs, preorders: rankCards(sortCards(preorders.map(toCard)), { preorder: true, today }).slice(0, 8), latestSets: bySet };
}

// The home's first tab (owner, 2026-12-18: "Lets just change it to boxes for now and see how it performs in 7 days"; "cases are
// important"): in-stock booster boxes and cases, the newest set first; inside a set its Play Booster Box Case, Play Booster Box,
// Collector Booster Box Case, then Collector Booster Box. Eight at most. Pure.
const BOX_CASE_ORDER = ["Play Booster Box Case", "Play Booster Box", "Collector Booster Box Case", "Collector Booster Box"];
export function boxesAndCases(items: readonly ProductCardData[], limit = 8): ProductCardData[] {
  const rank = (p: ProductCardData) => {
    const i = BOX_CASE_ORDER.indexOf(p.productType ?? "");
    return i < 0 ? BOX_CASE_ORDER.length : i;
  };
  return items
    .filter((p, i, all) => all.findIndex((q) => q.slug === p.slug) === i)
    .sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || (a.setCode ?? "").localeCompare(b.setCode ?? "") || rank(a) - rank(b))
    .slice(0, limit);
}

export interface RegionOverview {
  products: number;
  inStock: number;
  stores: number;
  storesRead: number;
  lastChecked: Date | null;
}

// StoreStat has a row for TCGplayer too (the importer reads it like a store);
// store counts and "last checked" are about the stores.
const STORES_ONLY = { store: { not: TCGPLAYER.key } };

export async function regionOverview(market: Market): Promise<RegionOverview> {
  const [products, inStock, stores] = await Promise.all([
    prisma.productStat.count({ where: { market } }),
    prisma.productStat.count({ where: { market, ...OPEN } }),
    prisma.storeStat.aggregate({ where: { market, listed: { gt: 0 }, ...STORES_ONLY }, _count: { _all: true }, _max: { lastOkAt: true } }),
  ]);
  const read = await prisma.storeStat.count({ where: { market, ...STORES_ONLY } });
  return { products, inStock, stores: stores._count._all, storesRead: read, lastChecked: stores._max.lastOkAt ?? null };
}

/** When the market's stores were last read successfully: the "Prices checked" line on listing pages. One aggregate. */
export async function lastCheckedAt(market: Market): Promise<Date | null> {
  const r = await prisma.storeStat.aggregate({ where: { market, ...STORES_ONLY }, _max: { lastOkAt: true } });
  return r._max.lastOkAt ?? null;
}

export async function allRegionOverviews(): Promise<Record<string, { products: number; inStock: number; stores: number }>> {
  const [listed, open, stores] = await Promise.all([
    prisma.productStat.groupBy({ by: ["market"], _count: { _all: true } }),
    prisma.productStat.groupBy({ by: ["market"], where: OPEN, _count: { _all: true } }),
    prisma.storeStat.groupBy({ by: ["market"], where: { listed: { gt: 0 }, ...STORES_ONLY }, _count: { _all: true } }),
  ]);
  const out: Record<string, { products: number; inStock: number; stores: number }> = {};
  for (const r of listed) (out[r.market] ??= { products: 0, inStock: 0, stores: 0 }).products = r._count._all;
  for (const r of open) (out[r.market] ??= { products: 0, inStock: 0, stores: 0 }).inStock = r._count._all;
  for (const r of stores) (out[r.market] ??= { products: 0, inStock: 0, stores: 0 }).stores = r._count._all;
  return out;
}

export interface OfferView {
  store: string;
  storeName: string;
  storeHost: string;
  title: string;
  url: string;
  priceCents: number;
  inStock: boolean;
  lastSeen: string;
  /** Units at this price where the source says (TCGplayer's cheapest listing); null = not stated. 1 = the next buyer takes it. */
  quantity?: number | null;
  /** A marketplace (TCGplayer), not a store: ranked like one, never counted as one. */
  marketplace: boolean;
  /** The store's own country (ISO, stores.json): shown on EU rows, where one region spans many countries (UI pass 2026-12-16). */
  storeCountry?: string;
}

/** A product's TCGplayer offer, in US cents. Shown outside the US as a US marketplace only. */
export interface UsMarketplaceOffer {
  title: string; // TCGplayer's own product name: a clean eBay search
  url: string;
  priceCents: number;
  inStock: boolean;
  lastSeen: string;
}

export interface ProductPageData {
  id: string;
  slug: string;
  name: string;
  productType: string;
  setCode: string | null;
  imageUrl: string | null;
  offers: OfferView[];
  stats: { market: string; lowestPriceCents: number | null; inStockStores: number; listedStores: number; marketplaceOpen: boolean; medianOpenCents: number | null }[];
  /**
   * Outside the US only: the product's TCGplayer offer, priced in US$. NEVER
   * merged into `offers` — a region only compares prices in its own currency,
   * so this stays out of the ranking, the headline price and the JSON-LD. In
   * the US it is null because TCGplayer is already one of `offers`.
   */
  usMarketplace: UsMarketplaceOffer | null;
}

const offerSelect = { store: true, title: true, url: true, priceCents: true, inStock: true, lastSeen: true, quantity: true } as const;

function toOfferView(o: { store: string; title: string; url: string; priceCents: number; inStock: boolean; lastSeen: Date; quantity?: number | null }): OfferView {
  const s = STORE_BY_KEY.get(o.store);
  return {
    store: o.store,
    storeName: s?.name ?? o.store,
    storeHost: s ? storeHost(s) : "",
    title: o.title,
    url: o.url,
    priceCents: o.priceCents,
    inStock: o.inStock,
    lastSeen: o.lastSeen.toISOString(),
    quantity: o.quantity ?? null,
    marketplace: !!s && isMarketplace(s),
    storeCountry: s?.country,
  };
}

/**
 * The most store rows a product page reads in one market: above every product today (the most listed has 146), so the page shows
 * every store that lists it. tests/product-offers-cap.test.ts checks it on the committed data.
 */
export const PRODUCT_OFFERS_TAKE = 200;

export async function productPage(slug: string, market: Market): Promise<ProductPageData | null> {
  const p = await prisma.product.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      productType: true,
      setCode: true,
      imageUrl: true,
      offers: {
        where: { market },
        // In stock first, cheapest first, BEFORE the cap (2026-11-14, ported from DexCompare): the read had no order, so on the
        // 48 product pages more than 80 stores list it kept 80 arbitrary stores and could lose the cheapest in-stock one.
        orderBy: [{ inStock: "desc" }, { priceCents: "asc" }, { store: "asc" }],
        take: PRODUCT_OFFERS_TAKE,
        select: offerSelect,
      },
      stats: { select: { market: true, lowestPriceCents: true, inStockStores: true, listedStores: true, marketplaceOpen: true, medianOpenCents: true } },
    },
  });
  if (!p) return null;
  const offers = rankOffers(cheaperDeliveryFirst(p.offers.map(toOfferView), market));
  // One row by its unique key, five columns: the cheapest read a page can make.
  const tcg =
    market === TCGPLAYER.market
      ? null
      : await prisma.offer.findUnique({
          where: { productId_store: { productId: p.id, store: TCGPLAYER.key } },
          select: { title: true, url: true, priceCents: true, inStock: true, lastSeen: true },
        });
  return { ...p, offers, usMarketplace: tcg ? { ...tcg, lastSeen: tcg.lastSeen.toISOString() } : null };
}

/** Rows per page on the browse and store pages. Each page is its own cached URL. */
export const PAGE_SIZE = 48;

/**
 * One page of a store's listings, in stock first then cheapest. Paged in SQL:
 * a big store has 1,400 rows, and each page is rendered (and cached) on its own,
 * so a page reads only its own rows. The page count comes from StoreStat.listed.
 */
export async function storeOffers(store: string, page = 1) {
  const rows = await prisma.offer.findMany({
    where: { store },
    orderBy: [{ inStock: "desc" }, { priceCents: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      priceCents: true,
      inStock: true,
      lastSeen: true,
      url: true,
      product: { select: { slug: true, name: true, productType: true, setCode: true, imageUrl: true } },
    },
  });
  return rows;
}

export async function storeStats(market: Market) {
  return prisma.storeStat.findMany({
    where: { market },
    select: { store: true, listed: true, inStock: true, lastOkAt: true, lastError: true },
  });
}

export async function storeStat(store: string) {
  return prisma.storeStat.findUnique({ where: { store }, select: { listed: true, inStock: true, lastOkAt: true, lastError: true, dormant: true } });
}

/** Per set: how many products the market lists and how many are in stock (at a store or on TCGplayer). */
export async function setCounts(market: Market): Promise<Map<string, { products: number; inStock: number }>> {
  const rows = await prisma.productStat.findMany({
    where: { market, product: { setCode: { not: null } } },
    select: { inStockStores: true, marketplaceOpen: true, product: { select: { setCode: true } } },
  });
  const out = new Map<string, { products: number; inStock: number }>();
  for (const r of rows) {
    const code = r.product.setCode!;
    const c = out.get(code) ?? { products: 0, inStock: 0 };
    c.products++;
    if (r.inStockStores > 0 || r.marketplaceOpen) c.inStock++;
    out.set(code, c);
  }
  return out;
}

/** The codes of every set with at least one product in this market (what the menus may link; lib/release.ts menuSets). */
export async function listedSetCodes(market: Market): Promise<Set<string>> {
  return new Set([...(await setCounts(market))].filter(([, c]) => c.products > 0).map(([code]) => code));
}

/** Other products from the same set in this market (product page, "more from"). */
export async function relatedProducts(market: Market, setCode: string, excludeSlug: string, take = 8): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, product: { setCode, slug: { not: excludeSlug } } },
    take: 40,
    select: cardSelect,
  });
  return sortCards(rows.map(toCard)).slice(0, take);
}

/** A product of one set and its offers in one market, ranked (open first, cheapest first). */
export interface SetOfferGroup {
  product: ProductCardData;
  offers: OfferView[];
}

// Bounds for setOfferGroups: a set has a few dozen sealed products in a market (Star Trek: up to 36 before the 2026-10-26 classifier
// cleanup, which a bound of 30 cut short) and a new set's product is listed by a few dozen stores at most.
const SET_GROUPS_TAKE = 60;
const SET_GROUP_OFFERS_TAKE = 40;

/**
 * Every product of one set listed in the market, each with its stores' offers —
 * the pre-order pages' price lists. One scoped read (a set × a market), capped
 * twice: the product count and the offers per product. Products in typeRank
 * order (booster box first).
 */
export async function setOfferGroups(market: Market, setCode: string): Promise<SetOfferGroup[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, product: { setCode } },
    take: SET_GROUPS_TAKE,
    select: {
      ...cardSelect,
      product: { select: { ...cardSelect.product.select, offers: { where: { market }, orderBy: [{ inStock: "desc" }, { priceCents: "asc" }, { store: "asc" }], take: SET_GROUP_OFFERS_TAKE, select: offerSelect } } },
    },
  });
  return rows
    .map(({ product: { offers, ...product }, ...stat }) => ({ product: toCard({ ...stat, product }), offers: rankOffers(cheaperDeliveryFirst(offers.map(toOfferView), market)) }))
    .sort((a, b) => typeRank(a.product.productType) - typeRank(b.product.productType) || a.product.name.localeCompare(b.product.name));
}

/**
 * A set's TCGplayer offers (the US marketplace, priced in US$), by product slug: the pre-order page's marketplace row outside the US,
 * where TCGplayer is never one of the region's offers. One read scoped to the set and to TCGplayer, capped like setOfferGroups.
 */
export async function setMarketplaceOffers(setCode: string): Promise<Map<string, UsMarketplaceOffer>> {
  const rows = await prisma.offer.findMany({
    where: { store: TCGPLAYER.key, product: { setCode } },
    take: SET_GROUPS_TAKE,
    select: { title: true, url: true, priceCents: true, inStock: true, lastSeen: true, product: { select: { slug: true } } },
  });
  return new Map(rows.map(({ product, lastSeen, ...o }) => [product.slug, { ...o, lastSeen: lastSeen.toISOString() }]));
}

/** A set's products by type, each with its photo and how many stores list it in all the markets together: the pre-order page's link picture. */
export async function setPhotos(setCode: string): Promise<SetPhoto[]> {
  const rows = await prisma.product.findMany({
    where: { setCode, imageUrl: { not: null } },
    take: 80,
    select: { productType: true, imageUrl: true, stats: { select: { listedStores: true } } },
  });
  return rows.map(({ stats, ...p }) => ({ ...p, listedStores: stats.reduce((n, s) => n + s.listedStores, 0) }));
}

/**
 * How far a set reaches across all seven markets: the distinct stores (never a marketplace) that list any of its products, and the
 * markets those stores are in. One GROUP BY by store, scoped to the set: at most one small row per store.
 */
export async function setStoreReach(setCode: string): Promise<{ stores: number; markets: number }> {
  const rows = await prisma.offer.groupBy({ by: ["store"], where: { store: { not: TCGPLAYER.key }, product: { setCode } } });
  const markets = new Set(rows.flatMap((r) => STORE_BY_KEY.get(r.store)?.market ?? []));
  return { stores: rows.length, markets: markets.size };
}

// The headline set products a buyer prices a new set by. The release calendar
// and the set page's "cheapest way to buy packs" strip read these.
export const CALENDAR_TYPES = ["Play Booster Box", "Collector Booster Box", "Bundle"];

/**
 * Release calendar: for the given sets, the cheapest OPEN booster box, ETB and
 * bundle in the market. One scoped read: a handful of sets × three types.
 */
export async function calendarProducts(market: Market, setCodes: string[]): Promise<Map<string, ProductCardData[]>> {
  const out = new Map<string, ProductCardData[]>();
  if (!setCodes.length) return out;
  const rows = await prisma.productStat.findMany({
    where: { market, ...OPEN, product: { setCode: { in: setCodes }, productType: { in: CALENDAR_TYPES } } },
    take: setCodes.length * CALENDAR_TYPES.length * 3,
    select: cardSelect,
  });
  for (const p of sortCards(rows.map(toCard))) {
    const list = out.get(p.setCode!) ?? out.set(p.setCode!, []).get(p.setCode!)!;
    if (!list.some((x) => x.productType === p.productType)) list.push(p); // cheapest per type: sortCards put it first
  }
  return out;
}

/**
 * The markets that list a product of this set / of this type — the regions its
 * set or type page is indexable in (the page is noindex where it lists
 * nothing), for hreflang. One small GROUP BY: at most seven rows.
 */
export async function marketsWithSet(setCode: string): Promise<Market[]> {
  const rows = await prisma.productStat.groupBy({ by: ["market"], where: { product: { setCode } } });
  return rows.map((r) => r.market as Market);
}

export async function marketsWithType(typeLabel: string): Promise<Market[]> {
  const rows = await prisma.productStat.groupBy({ by: ["market"], where: { product: { productType: typeLabel } } });
  return rows.map((r) => r.market as Market);
}

/** Passes the browse/sitemap bar in a market: something to buy or something to compare (COMPARABLE, for one row). */
export function comparable(s: { inStockStores: number; listedStores: number; marketplaceOpen: boolean }): boolean {
  return s.inStockStores > 0 || s.marketplaceOpen || s.listedStores >= 2;
}

/** One product type's listings at one store: how many it lists, has in stock, and has in stock at the region's cheapest price. */
export interface StoreTypeRow {
  productType: string;
  listed: number;
  inStock: number;
  /** In stock at or under the product's cheapest open price in the market (the store is the cheapest, or tied). */
  cheapest: number;
  /** The set codes its listings of this type come from. */
  sets: string[];
}

/**
 * What a store's page says about it in its intro (SEO release, 2026-10-21): its listings grouped by product type. One store's rows
 * only (rule 1: scoped to one entity), at most one row per product type; from the public files, or one GROUP BY on Neon.
 */
export async function storeTypeRows(store: string): Promise<StoreTypeRow[]> {
  const fromFiles = (): StoreTypeRow[] => {
    const acc = new Map<string, StoreTypeRow>();
    for (const o of publicRowsBy("Offer", "store", [store])) {
      const p = publicRowsBy("Product", "id", [o.productId])[0];
      if (!p) continue;
      const type = String(p.productType);
      const row = acc.get(type) ?? { productType: type, listed: 0, inStock: 0, cheapest: 0, sets: [] };
      row.listed++;
      if (o.inStock === true) {
        row.inStock++;
        const st = publicRowsBy("ProductStat", "productId", [o.productId]).find((x) => x.market === o.market);
        const low = (st?.lowestPriceCents as number | null | undefined) ?? null;
        if (low != null && (o.priceCents as number) <= low) row.cheapest++;
      }
      if (p.setCode != null && !row.sets.includes(String(p.setCode))) row.sets.push(String(p.setCode));
      acc.set(type, row);
    }
    return [...acc.values()];
  };
  return routeRaw(fromFiles, () => prisma.$queryRaw<StoreTypeRow[]>`
    SELECT p."productType" AS "productType",
      count(*)::int AS "listed",
      (count(*) FILTER (WHERE o."inStock"))::int AS "inStock",
      (count(*) FILTER (WHERE o."inStock" AND s."lowestPriceCents" IS NOT NULL AND o."priceCents" <= s."lowestPriceCents"))::int AS "cheapest",
      coalesce(array_agg(DISTINCT p."setCode") FILTER (WHERE p."setCode" IS NOT NULL), '{}') AS "sets"
    FROM "Offer" o
    JOIN "Product" p ON p."id" = o."productId"
    LEFT JOIN "ProductStat" s ON s."productId" = o."productId" AND s."market" = o."market"
    WHERE o."store" = ${store}
    GROUP BY 1
    LIMIT 32`);
}

/** The cards of the given products in one market, in the order given (at most 48: a section's worth). */
export async function cardsBySlugs(market: Market, slugs: readonly string[]): Promise<ProductCardData[]> {
  const some = [...new Set(slugs)].slice(0, 48);
  if (!some.length) return [];
  const rows = await prisma.productStat.findMany({ where: { market, product: { slug: { in: some } } }, take: some.length, select: cardSelect });
  const bySlug = new Map(rows.map(toCard).map((c) => [c.slug, c]));
  return some.map((s) => bySlug.get(s)).filter((c): c is ProductCardData => !!c);
}

/** One tile of the TCGplayer product strip (components/TcgplayerStrip.tsx): a real product with its photo and TCGplayer's price. */
export interface TcgplayerTile {
  slug: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  url: string;
  /** Rails only (boxes and cases, lib/sealed-rank.ts): the product's set (its page slug), type and views + buy clicks × CLICK_WEIGHT. */
  set?: string;
  type?: string;
  pop?: number;
  /** A single card, not a sealed product (lib/ad-singles.ts, owner 2026-12-19: 1 single to 2 sealed in the ads). */
  kind?: "single";
}

/**
 * The TCGplayer strip's tiles: in-stock TCGplayer offers for products with a photo, newest sets first (a set's own when `setCode`
 * is given), headline types (boxes, bundles) before the rest, at most three per set site-wide. One read scoped to TCGplayer and to one set
 * or the ten newest, capped; the TCGplayer price is US$
 * and the strip says so outside the US. An ad, never a price claim: nothing ranks or sorts by it.
 */
export async function tcgplayerTiles(opts: { setCode?: string; exclude?: string; take?: number; minCents?: number } = {}): Promise<TcgplayerTile[]> {
  const rows = await prisma.offer.findMany({
    // Site-wide, only the ten newest sets' rows: the strip shows the newest sets anyway, and the read stays small (src/lib/db.ts).
    where: { store: TCGPLAYER.key, inStock: true, product: { imageUrl: { not: null }, setCode: opts.setCode ?? { in: SETS.slice(0, 10).map((s) => s.code) } } },
    take: 400,
    select: { url: true, priceCents: true, product: { select: { slug: true, name: true, imageUrl: true, setCode: true, productType: true } } },
  });
  const release = (code: string | null) => (code ? SET_BY_CODE.get(code)?.releaseDate ?? "" : "");
  const headline = (t: string) => (HEADLINE_TYPES.includes(t) ? HEADLINE_TYPES.indexOf(t) : HEADLINE_TYPES.length);
  const sorted = rows
    .filter((r) => r.product.imageUrl && r.product.slug !== opts.exclude && r.priceCents > 0 && r.priceCents >= (opts.minCents ?? 0))
    // `minCents` is the front pages' floor (feature-floor.ts, owner 2026-11-12): TCGplayer prices are US$, and the dearer product leads within a set.
    .sort((a, b) =>
      release(b.product.setCode).localeCompare(release(a.product.setCode)) ||
      (opts.minCents ? 0 : headline(a.product.productType) - headline(b.product.productType)) ||
      b.priceCents - a.priceCents);
  // Site-wide, at most three per set, so one big release does not fill the strip.
  const perSet = new Map<string | null, number>();
  const picked: typeof sorted = [];
  for (const r of sorted) {
    if (picked.length >= (opts.take ?? 10)) break;
    const n = perSet.get(r.product.setCode) ?? 0;
    if (!opts.setCode && n >= 3) continue;
    perSet.set(r.product.setCode, n + 1);
    picked.push(r);
  }
  return picked.map((r) => ({ slug: r.product.slug, name: r.product.name, imageUrl: r.product.imageUrl!, priceCents: r.priceCents, url: r.url, type: r.product.productType }));
}

/**
 * The TCGplayer side rails' tiles (owner, 2026-12-08: "most popular first at the top for both sides"): in-stock TCGplayer offers
 * for sealed products with a photo in the twenty newest sets, one per product, ordered by lib/home-rank.ts (each product's pages'
 * views and buy clicks from data/demand.json, times what a click can earn) with exploration off, so the order is plain popularity.
 * An ad, never a price claim.
 */
export async function railTcgplayerTiles(take = 10): Promise<TcgplayerTile[]> {
  const rows = await prisma.offer.findMany({
    where: { store: TCGPLAYER.key, inStock: true, product: { imageUrl: { not: null }, setCode: { in: SETS.slice(0, 20).map((s) => s.code) } } },
    take: 800,
    select: { url: true, priceCents: true, product: { select: { slug: true, name: true, imageUrl: true, setCode: true, productType: true } } },
  });
  const one = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (!r.product.imageUrl || r.priceCents <= 0) continue;
    const held = one.get(r.product.slug);
    if (!held || r.priceCents < held.priceCents) one.set(r.product.slug, r);
  }
  const facts = (r: (typeof rows)[number]): RankFacts => ({ pathSuffix: `/p/${r.product.slug}`, clickKey: r.product.slug, priceCents: r.priceCents, marketplace: true, paidRows: 1, releaseDate: r.product.setCode ? SET_BY_CODE.get(r.product.setCode)?.releaseDate ?? null : null });
  // Strict popularity (owner, 2026-12-08: "most popular first"): views + buy clicks × CLICK_WEIGHT, highest first; the value order
  // (price, newness) only breaks ties and orders products nobody has viewed yet. A stable sort keeps it.
  const pop = (r: (typeof rows)[number]) => {
    const [views, clicks] = demandOf(facts(r), HOME_DEMAND);
    return views + clicks * CLICK_WEIGHT;
  };
  return rankItems([...one.values()], facts, HOME_DEMAND, { explore: false })
    .map((r) => ({ r, p: pop(r) }))
    .sort((a, b) => b.p - a.p)
    .slice(0, take)
    .map(({ r, p }) => ({
      slug: r.product.slug,
      name: r.product.name,
      imageUrl: r.product.imageUrl!,
      priceCents: r.priceCents,
      url: r.url,
      ...(r.product.setCode ? { set: SET_BY_CODE.get(r.product.setCode)?.slug ?? r.product.setCode } : {}),
      ...(r.product.productType ? { type: r.product.productType } : {}),
      pop: p,
    }));
}

/**
 * The hottest single cards as ad tiles (owner, 2026-12-19; lib/ad-singles.ts): the chase cards (data/cards/top.json, each sealed set's
 * dearest) of the sets whose sealed product is most popular in `popular` (the rails' strict popularity order), then the newest sets,
 * round-robin, US$10-500 at TCGplayer's market price, each linking to its TCGplayer product page. No database read.
 */
export function hotSingleTiles(popular: readonly TcgplayerTile[], take = SINGLE_POOL): TcgplayerTile[] {
  try {
    const top = readTop().bySealed;
    const slugCode = new Map(SETS.map((s) => [s.slug, s.code]));
    const sets = [...popular.map((t) => t.set).filter((s): s is string => !!s), ...SETS.slice(0, 20).map((s) => s.slug)];
    const cardsOf = (slug: string): SingleCard[] => (top[slugCode.get(slug) ?? ""] ?? []).map((c) => ({ id: c.id, name: c.n, cents: c.v, set: slug }));
    return pickSingles(sets, cardsOf, take).map((c) => ({ slug: `card-${c.id}`, name: c.name, imageUrl: singleImage(c.id), priceCents: c.cents, url: singleUrl(c.id), set: c.set, type: "Single card", kind: "single" as const }));
  } catch {
    return [];
  }
}

/** Sealed tiles with the hottest singles dealt in, one in three (owner, 2026-12-19). `set`: that set's own cards first. */
export function withSingles(sealed: readonly TcgplayerTile[], singles: readonly TcgplayerTile[], set?: string | null): TcgplayerTile[] {
  return mixSingles(sealed, ownSetFirst(singles, set));
}

/**
 * Boxes and cases everywhere (owner, 2026-12-18; lib/sealed-rank.ts): the rails' tiles in the shared order: the popular SET first,
 * then its case, box, bundle; anything else only to fill. Every tile is a live TCGplayer row. Replaces strict popularity
 * (2026-12-08) for the rails and the phone strips only; the takeover's TCGplayer feed keeps its own order.
 */
export function boxFirstTiles(tiles: readonly TcgplayerTile[], take = 10): TcgplayerTile[] {
  return orderSealed(tiles, (t) => ({ set: t.set ?? null, type: `${t.type ?? ""} ${t.name}`, pop: t.pop ?? 0, live: true }), { limit: take, min: take });
}

/** The home pages' two shop cards and the hero's pair (components/HomeAds.tsx): the most looked-at sealed on TCGplayer, a case, then a box,
 * and so on in turn (owner, 2026-12-31: "Cases first as well. Big ticket items"). */
export const homeAdTiles = async (): Promise<TcgplayerTile[]> => casesFirst(await railTcgplayerTiles(120), (t) => t.name, (t) => t.priceCents).slice(0, 12);

/** A set's TCGplayer tiles, topped up with the newest sets' so a small set still gets a full strip (no product twice). */
export async function setTcgplayerTiles(setCode: string | null, exclude?: string, take = 10): Promise<TcgplayerTile[]> {
  const setSlug = setCode ? SET_BY_CODE.get(setCode)?.slug : undefined;
  const own = setCode ? (await tcgplayerTiles({ setCode, exclude, take })).map((t) => (setSlug ? { ...t, set: setSlug } : t)) : [];
  const sealed = own.length >= take ? own : [...own, ...(await tcgplayerTiles({ exclude, take: take * 2 })).filter((t) => !own.some((o) => o.slug === t.slug))].slice(0, take);
  // One in three a single (owner, 2026-12-19): this set's chase cards first, then the hottest sets'.
  const slug = setCode ? SET_BY_CODE.get(setCode)?.slug ?? null : null;
  const pop = slug ? [{ set: slug } as TcgplayerTile] : [];
  return withSingles(sealed, hotSingleTiles(pop, Math.ceil(take / 2)), slug);
}

/**
 * Every in-stock TCGplayer offer as `slug → [US cents, TCGplayer product id or URL]` (lib/tile-tcg.ts packs it), for the test kit's tt1
 * tile line (components/TileTcg.tsx), read by the browser from /api/tile-tcg. One read scoped to TCGplayer; an ad, never a price claim.
 */
export async function tileTcgOffers(): Promise<{ slug: string; priceCents: number; url: string }[]> {
  const rows = await prisma.offer.findMany({
    where: { store: TCGPLAYER.key, inStock: true },
    take: 5000,
    select: { url: true, priceCents: true, product: { select: { slug: true } } },
  });
  return rows.filter((r) => r.priceCents > 0 && r.url).map((r) => ({ slug: r.product.slug, priceCents: r.priceCents, url: r.url }));
}
