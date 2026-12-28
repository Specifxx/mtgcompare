// "WE FOUND THIS CHEAPER" (owner, 2026-12-28: "tailor ads for them, that slide into the page … we found this product on eBay for you for
// much cheaper"). For a product this visitor already opened: one real listing, on eBay or (US) TCGplayer, that is clearly under the
// cheapest shop. The same file on DexCompare and MTG Compare; GET /api/cheaper/<region> lists a region's finds (lib/cheaper-server.ts), for
// the "Suggested for you" panel (components/SuggestedForYou.tsx): there is no pop-up of its own.
//
//   • Real listings only: the product's own eBay feed (never its type's), new, inside the 26 hours; never an estimate.
//   • The page's own rules decide what may be shown (ebay-offer-row.ts): the price band, the pack count, and the 75%-of-the-median bar,
//     under which a listing is another product more often than a bargain.
//   • eBay must beat every shop AND TCGplayer, with its postage stated and counted. TCGplayer is compared with the cheapest shop, US only.
//   • Only in the shops' own currency (never NZ, SG or AE), never converted. Never a pre-order: a seller's pre-sale is not a deal.
//   • What a browser opened never leaves it (suggest-panel.ts SEEN_KEY, /privacy): everybody in a region is sent the same list, and the
//     browser picks from it.
// Pure, apart from the one fetch at the end.
import { sameSet, withoutThisPage } from "./suggest-panel";
import { ebayMayBeBest, listingCents, pickListing, type PriceFloor } from "./ebay-offer-row";

export const CHEAPER = {
  MIN_PCT: 10,
  MIN_CENTS: 200,
  /** Shops that must have it in stock: one dear shop alone says nothing about what it costs. */
  MIN_SHOPS: 2,
  /** Products read for a region's list, the most stocked first, and finds it holds at most. */
  READ: 800,
  LIST: 80,
  /** A listing older than this is not offered, whatever a cache still holds. */
  MAX_AGE_MS: 36 * 3600_000,
  /** Finds that open the panel, before its usual suggestions. */
  LEAD: 3,
} as const;

export interface CheaperFind {
  venue: "ebay" | "tcgplayer";
  slug: string;
  name: string;
  imageUrl: string | null;
  /** Our tagged link to the listing. */
  href: string;
  /** What the buyer pays there, known postage included. */
  totalCents: number;
  /** eBay: 0 is free postage. TCGplayer: null, it adds postage at its checkout. */
  postageCents: number | null;
  shopCents: number;
  shopName: string;
  savePct: number;
  currency: string;
  /** ISO time the listing was read. */
  checkedAt: string;
}

export interface CheaperOffer {
  storeName: string;
  priceCents: number;
  marketplace: boolean;
  lastSeen: string;
}

export interface CheaperListing {
  title: string;
  price: { value: string; currency: string };
  ship?: { free?: boolean; value?: string; currency?: string };
  url: string;
}

export interface CheaperInput {
  slug: string;
  name: string;
  imageUrl: string | null;
  currency: string;
  /** The region's offers open today. */
  open: readonly CheaperOffer[];
  /** The product's own fresh eBay listings; empty where eBay prices in another currency. */
  listings: readonly CheaperListing[];
  fetchedAt: string | null;
  floor: PriceFloor | null;
  packs: number | null;
  /** The tagged TCGplayer link, in the US. */
  tcgHref: string | null;
}

/** Whole % under the shop, or null when it is not clearly cheaper. */
function saving(totalCents: number, shopCents: number): number | null {
  const save = shopCents - totalCents;
  const pct = Math.floor((save / shopCents) * 100);
  return save >= CHEAPER.MIN_CENTS && pct >= CHEAPER.MIN_PCT ? pct : null;
}

export function cheaperFind(p: CheaperInput): CheaperFind | null {
  const cheapest = (xs: readonly CheaperOffer[]) => xs.reduce<CheaperOffer | null>((m, o) => (!m || o.priceCents < m.priceCents ? o : m), null);
  const shops = p.open.filter((o) => !o.marketplace);
  const shop = cheapest(shops);
  if (!shop || shops.length < CHEAPER.MIN_SHOPS) return null;
  const tcg = cheapest(p.open.filter((o) => o.marketplace));
  const base = { slug: p.slug, name: p.name, imageUrl: p.imageUrl, shopCents: shop.priceCents, shopName: shop.storeName, currency: p.currency };

  // Postage stated, in the same currency: a listing that hides it is never "cheaper".
  const stated = p.listings.filter((l) => l.price.currency === p.currency && (l.ship?.free || (l.ship?.value && l.ship.currency === p.currency)));
  const pick = p.floor && p.fetchedAt ? pickListing(stated, p.floor, p.packs) : null;
  const item = pick ? listingCents(pick.price.value) : null;
  if (pick && item) {
    const postageCents = pick.ship?.free ? 0 : Math.round(Number(pick.ship?.value) * 100);
    const totalCents = item + postageCents;
    const savePct = saving(totalCents, shop.priceCents);
    if (savePct != null && ebayMayBeBest(item, p.floor) && (!tcg || totalCents < tcg.priceCents)) return { ...base, venue: "ebay", href: pick.url, totalCents, postageCents, savePct, checkedAt: p.fetchedAt! };
  }

  if (tcg && p.tcgHref && ebayMayBeBest(tcg.priceCents, p.floor)) {
    const savePct = saving(tcg.priceCents, shop.priceCents);
    if (savePct != null) return { ...base, venue: "tcgplayer", href: p.tcgHref, totalCents: tcg.priceCents, postageCents: null, savePct, checkedAt: tcg.lastSeen };
  }
  return null;
}

/** Still recent enough to show. */
export function findIsFresh(f: Pick<CheaperFind, "checkedAt">, now: number): boolean {
  const at = Date.parse(f.checkedAt);
  return Number.isFinite(at) && now - at <= CHEAPER.MAX_AGE_MS;
}

export type FindWhy = "opened" | "set" | "popular";

/**
 * The region's finds in the order this visitor should see them: products they opened, then other products of the sets they opened, then
 * the rest; the largest saving first inside each. Never the product whose page this is, never one read too long ago. Pure.
 */
export function orderFinds(finds: readonly CheaperFind[], seen: readonly string[], path: string, now: number): (CheaperFind & { why: FindWhy })[] {
  const why = (f: CheaperFind): FindWhy => (seen.includes(f.slug) ? "opened" : seen.some((s) => sameSet(s, f.slug)) ? "set" : "popular");
  const place: Record<FindWhy, number> = { opened: 0, set: 1, popular: 2 };
  return withoutThisPage(finds, path)
    .filter((f) => findIsFresh(f, now))
    .map((f) => ({ ...f, why: why(f) }))
    .sort((a, b) => place[a.why] - place[b.why] || b.savePct - a.savePct);
}

/** "33% under the cheapest shop, postage included" / "12% under the cheapest shop, before postage". */
export function cheaperNote(f: Pick<CheaperFind, "savePct" | "postageCents">): string {
  return `${f.savePct}% under the cheapest shop, ${f.postageCents == null ? "before postage" : "postage included"}`;
}

/** What a find says in the panel's narrow row: "15% under shops", and what its price says about shipping. */
export function findLine(f: Pick<CheaperFind, "savePct" | "postageCents">): { note: string; ship: string } {
  return { note: `${f.savePct}% under shops`, ship: f.postageCents == null ? "+ shipping" : "shipped" };
}

/**
 * The panel's list with this visitor's finds in front (`finds` as orderFinds gives them), a product or listing never twice, and the line
 * under its title: it speaks of what they viewed only when the first find is that very product, or one of its set. Pure.
 */
export function withFinds<T extends { key: string; href: string }>(finds: readonly (CheaperFind & { why: FindWhy })[], rest: readonly T[], tile: (f: CheaperFind) => T): { items: T[]; lead?: string } {
  const top = finds.filter((f) => f.imageUrl).slice(0, CHEAPER.LEAD);
  if (!top.length) return { items: [...rest] };
  const keys = new Set(top.map((f) => f.slug));
  const hrefs = new Set(top.map((f) => f.href));
  return {
    items: [...top.map(tile), ...rest.filter((t) => !keys.has(t.key) && !hrefs.has(t.href))],
    lead: { opened: "What you viewed, for less", set: "Like what you viewed, for less", popular: "Found under the shops' prices" }[top[0].why],
  };
}

const lists = new Map<string, Promise<CheaperFind[]>>();
/** The region's list, asked for once a page load. A failure is an empty list. */
export function loadFinds(region: string): Promise<CheaperFind[]> {
  let p = lists.get(region);
  if (!p) {
    p = fetch(`/api/cheaper/${region}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { finds?: CheaperFind[] } | null) => j?.finds ?? [])
      .catch(() => []);
    lists.set(region, p);
  }
  return p;
}
