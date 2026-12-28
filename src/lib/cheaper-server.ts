import { tcgplayerAffiliateUrl } from "./affiliate";
import { CHEAPER, cheaperFind, type CheaperFind } from "./cheaper-find";
import { productPage } from "./data";
import { prisma } from "./db";
import { marketplaceOf } from "./ebay-context";
import { ebayFloorFor, rowPacks } from "./ebay-offer-row";
import { listingsFor, prismaReadDeps } from "./ebay-read";
import { thumb } from "./images";
import { packsFor } from "./packs";
import { REGIONS, type Region } from "./regions";
import { isPreorderSet } from "./release";
import { offerStock } from "./sealed-offers";
import { TYPE_BY_LABEL } from "./sealed-title";
import { tcgMarketCents } from "./tcg-market";

// A region's "we found this cheaper" list (rules: lib/cheaper-find.ts), from the import's own rows: no eBay call. Server only.

/** One product's find in a region, or null. The price band is the product page's own (src/app/[region]/p/[slug]/page.tsx). */
export async function cheaperFor(region: Region, slug: string): Promise<CheaperFind | null> {
  const r = REGIONS[region];
  const p = await productPage(slug, r.market);
  if (!p || isPreorderSet(p.setCode)) return null;
  const open = p.offers.filter((o) => offerStock(o) === "open");
  if (!open.some((o) => !o.marketplace)) return null;
  const type = TYPE_BY_LABEL.get(p.productType);
  const here = p.stats.find((s) => s.market === r.market) ?? null;
  const floor = ebayFloorFor(open[0].priceCents, r.currency, here?.medianOpenCents, here?.inStockStores ?? 0, tcgMarketCents(p.slug, r.currency));
  const ebay = await listingsFor({ id: `item:${p.slug}`, kind: "item", slug: p.slug }, region, prismaReadDeps(prisma, process.env));
  const own = ebay.feed === "item" && !ebay.stale; // its type's or the sealed feed are other products
  const tcg = r.market === "US" ? open.find((o) => o.marketplace) : undefined;
  return cheaperFind({
    slug: p.slug,
    name: p.name,
    imageUrl: thumb(p.imageUrl, 200) ?? p.imageUrl,
    currency: r.currency,
    open,
    listings: own ? ebay.items : [],
    fetchedAt: own ? ebay.fetchedAt : null,
    floor,
    packs: rowPacks(type?.key, type ? packsFor(type.key, p.setCode, p.name) : null),
    tcgHref: tcg ? tcgplayerAffiliateUrl(tcg.url, region, "tcgplayer-suggest") : null,
  });
}

/** The region's finds among its most stocked products. Empty where shops and eBay charge different currencies (NZ, SG, AE). */
export async function cheaperList(region: Region): Promise<CheaperFind[]> {
  const r = REGIONS[region];
  if (marketplaceOf(region).currency !== r.currency) return [];
  const rows = await prisma.productStat.findMany({
    where: { market: r.market, inStockStores: { gt: 0 } },
    orderBy: [{ inStockStores: "desc" }, { productId: "asc" }],
    take: CHEAPER.READ,
    select: { product: { select: { slug: true } } },
  });
  const finds: CheaperFind[] = [];
  for (const { product } of rows) {
    const f = await cheaperFor(region, product.slug);
    if (f && finds.push(f) >= CHEAPER.LIST) break;
  }
  return finds;
}
