// "Buy the case" (owner, 2026-12-31: "More booster boxes and cases need buy click links pls … Cases first as well"): what the block above
// a box's prices needs (components/CaseBuy.tsx), on its page and in its quick view, for everybody. It replaces the plain case link and the
// one-line test cm1, which was to start on 2 January for half of visitors. The SAME set's case only (lib/case-link.ts caseFor), TCGplayer's
// price only while it has the case in stock, eBay's from the import. "About $Y a box" only when the case's own title states its count.
import { tcgplayerAffiliateUrl } from "./affiliate";
import { tcgAdPrice } from "./ad-price";
import { caseFor, pickCases, type CaseCandidate } from "./case-link";
import { tcgplayerTiles } from "./data";
import { marketplaceOf } from "./ebay-context";
import { ebayFloorFor, type PriceFloor } from "./ebay-offer-row";
import { REGIONS, type Region } from "./regions";
import { caseMaths } from "./sealed-rank";
import { tcgMarketCents } from "./tcg-market";

export interface CaseBuyData {
  slug: string;
  name: string;
  img: string | null;
  tcg: { href: string; price: string } | null;
  perBox: string | null;
  /** The band an eBay listing of the case must sit in, as on the case's own page. */
  floor: PriceFloor | null;
}

export async function caseBuyFor(p: Pick<CaseCandidate, "slug" | "productType" | "setCode">, related: readonly CaseCandidate[], region: Region, page: CasePage): Promise<CaseBuyData | null> {
  const kase = caseFor(p, related);
  return kase && p.setCode ? caseBuyOf(kase, region, page) : null;
}

/** Where a case is offered: a box's page or quick view, the cases page's own shelf, its set's page. */
export type CasePage = "item" | "quickview" | "cases" | "set";

type Kase = CaseCandidate & { imageUrl?: string | null };

export const caseBuysOf = (cards: readonly Kase[], region: Region, page: CasePage, limit = 6): Promise<CaseBuyData[]> => Promise.all(pickCases(cards, limit).map((c) => caseBuyOf(c, region, page)));

async function caseBuyOf(kase: Kase, region: Region, page: CasePage): Promise<CaseBuyData> {
  const tiles = await (kase.setCode ? tcgplayerTiles({ setCode: kase.setCode, take: 60 }) : Promise.resolve([])).catch(() => []);
  const t = tiles.find((x) => x.slug === kase.slug && x.priceCents > 0) ?? null;
  const maths = t ? caseMaths({ priceCents: null }, { priceCents: t.priceCents, title: t.name }) : null;
  const { currency } = REGIONS[region];
  const comparable = marketplaceOf(region).currency === currency;
  return {
    slug: kase.slug,
    name: kase.name,
    img: kase.imageUrl ?? null,
    tcg: t ? { href: tcgplayerAffiliateUrl(t.url, region, `${page}-case-tcg`), price: tcgAdPrice(t.priceCents, region) } : null,
    perBox: maths?.count && maths.perBoxCents ? tcgAdPrice(maths.perBoxCents, region) : null,
    floor: comparable ? ebayFloorFor(kase.lowestPriceCents, currency, null, kase.inStockStores, tcgMarketCents(kase.slug, currency)) : null,
  };
}
