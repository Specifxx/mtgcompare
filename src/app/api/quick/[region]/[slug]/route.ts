import { offerRowsData } from "@/components/OfferTable";
import { ebayQuery } from "@/components/Marketplaces";
import { mergedTarget } from "@/lib/culled";
import { productPage, setTcgplayerTiles } from "@/lib/data";
import { tcgplayerAffiliateUrl, tcgplayerSearchUrl, tilePlacement } from "@/lib/affiliate";
import { thumb } from "@/lib/images";
import { marketplaceOf } from "@/lib/ebay-context";
import { ebayFloorFor, rowPacks } from "@/lib/ebay-offer-row";
import { packsFor } from "@/lib/packs";
import { REGIONS, isRegion } from "@/lib/regions";
import { isPreorderSet } from "@/lib/release";
import { offerStock } from "@/lib/sealed-offers";
import { amazonCarries } from "@/lib/amazon";
import { amazonLiveFor } from "@/lib/amazon-live";
import { priceGap, shareText } from "@/lib/share-link";
import { money } from "@/lib/format";
import { TYPE_BY_LABEL } from "@/lib/sealed-title";
import { windowPoints } from "@/lib/history-access";
import { daysOfHistory, MIN_DAYS, readPriceHistory } from "@/lib/price-history";
import { storeDaysRecorded } from "@/lib/store-history";
import { convertUsd, readTcgHistory, readTcgMarket, TCG_SERIES, tcgMarketCents } from "@/lib/tcg-market";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import { caseBuyFor } from "@/lib/case-buy";
import { relatedWithFormats } from "@/lib/product-data";

// GET /api/quick/<region>/<slug>: a product card's quick view (components/QuickView.tsx), the product page's price table as data: the same
// rows (OfferTable.tsx offerRowsData), the same eBay pick arguments, so the same rows in the same order (TCGplayer first, then eBay and
// Amazon, then the stores; Amazon's row without its price). Rendered per request and kept by Vercel's CDN for a day, like the pages (the data only changes with a
// release, which empties the CDN), never ISR. /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";
const headers = { "Cache-Control": "public, max-age=3600", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN };

export async function GET(_req: Request, { params }: { params: { region: string; slug: string } }) {
  if (!isRegion(params.region)) return Response.json({ error: "unknown region" }, { status: 404, headers });
  const region = params.region;
  const r = REGIONS[region];
  // A card drawn before its page joined another product's (an older tab, a page the CDN still holds) opens that product's prices.
  const joined = mergedTarget(params.slug);
  const p = (await productPage(params.slug, r.market)) ?? (joined ? await productPage(joined, r.market) : null);
  if (!p || !p.offers.length) return Response.json({ error: "not listed here" }, { status: 404, headers });
  // As the product page computes them (src/app/[region]/p/[slug]/page.tsx).
  const type = TYPE_BY_LABEL.get(p.productType);
  const pre = isPreorderSet(p.setCode);
  // The pair the pop-up shows above the rows (owner, 2026-12-06: Rift Compare's listing ads): the set's TCGplayer tiles, the product page's own.
  const tiles = await setTcgplayerTiles(p.setCode, p.slug).catch(() => []);
  const packs = type ? packsFor(type.key, p.setCode, p.name) : null;
  const tcgplayer = p.offers.find((o) => o.marketplace) ?? p.usMarketplace;
  const best = p.offers.find((o) => offerStock(o) === "open");
  const cheapestCents = best?.priceCents ?? p.offers.reduce<number | null>((m, o) => (m == null || o.priceCents < m ? o.priceCents : m), null);
  const ebayComparable = marketplaceOf(region).currency === r.currency;
  const here = p.stats.find((s) => s.market === r.market) ?? null;
  const floor = ebayComparable ? ebayFloorFor(cheapestCents, r.currency, here?.medianOpenCents, here?.inStockStores ?? 0, tcgMarketCents(p.slug, r.currency)) : null;
  // The product page's Amazon row and tagged link (owner, 2026-11-06: a visitor-opened view of this one product is the Associates
  // policy's "pop-up windows in conjunction with your Site promoting Products closely associated with the materials on your Site"),
  // the item's own page where the import found its ASIN, but never Amazon's price: that stays on the product page (24-hour licence).
  const found = amazonLiveFor(p.slug, r.region);
  const amazonLink = found ? { asin: found.asin, url: found.url } : null;
  const { rows, tcg, amazon, storeOffers } = offerRowsData({ offers: p.offers, region, packs, placement: "quickview-table", pinned: { productName: p.name, tcgplayer, amazon: amazonLink, noAmazon: !amazonCarries(type?.key, !!found) } });
  const stores = storeOffers.filter((o) => !o.marketplace);
  // The same set's sealed case, above the rows and second among TCGplayer's listings (owner, 2026-12-31; lib/case-buy.ts).
  const kase = p.setCode ? await caseBuyFor(p, await relatedWithFormats(r.market, p.setCode, p.slug).catch(() => []), region, "quickview").catch(() => null) : null;
  const caseFirst = kase ? [...tiles.filter((t) => t.slug === kase.slug), ...tiles.filter((t) => t.slug !== kase.slug)] : tiles;
  // The price history chart under the rows (2026-11-17): the product page's own series as change-points, the same MIN_DAYS rule.
  const hist = readPriceHistory();
  const pts = hist && daysOfHistory(hist, r.market, p.slug) >= MIN_DAYS ? hist.series[r.market]?.[p.slug] : undefined;
  // TCGplayer's market price (lib/tcg-market.ts), converted to the region's currency here: the chart's dashed line.
  const tcgHist = readTcgHistory();
  const tcgFx = readTcgMarket()?.fx;
  const tcgPts = tcgHist && daysOfHistory(tcgHist, TCG_SERIES, p.slug) >= MIN_DAYS ? tcgHist.series[TCG_SERIES]?.[p.slug]?.map(([d, c, n]) => [d, convertUsd(c, r.currency, tcgFx), n] as [number, number | null, number]) : undefined;
  return Response.json(
    {
      slug: p.slug,
      // The free 7 days only: this answer is one copy for everybody (lib/history-access.ts). A member's browser asks /api/history for the rest.
      history: pts ? { through: hist!.through, pts: windowPoints(pts, hist!.through) } : null,
      tcgHistory: tcgPts?.length ? { through: tcgHist!.through, pts: windowPoints(tcgPts, tcgHist!.through) } : null,
      recorded: storeDaysRecorded(r.market, p.slug),
      stores: stores.length,
      inStock: stores.filter((o) => offerStock(o) === "open").length,
      rows,
      tcg,
      amazon,
      kase,
      ebay: { slug: p.slug, query: ebayQuery(p.name, tcgplayer), floor, packs: rowPacks(type?.key, packs), context: `item:${p.slug}` },
      ads: {
        // This product's own TCGplayer listing leads (owner, 2026-12-28), then the set's.
        tcg: [
          ...(tcgplayer && p.imageUrl && offerStock(tcgplayer) === "open"
            ? [{ slug: p.slug, name: p.name, imageUrl: thumb(p.imageUrl, 120) ?? p.imageUrl, priceCents: tcgplayer.priceCents, href: tcgplayerAffiliateUrl(tcgplayer.url, region, "tcgplayer-strip-quickview") }]
            : []),
          ...caseFirst.map((t) => ({ slug: t.slug, name: t.name, imageUrl: thumb(t.imageUrl, 120) ?? t.imageUrl, priceCents: t.priceCents, href: tcgplayerAffiliateUrl(t.url, region, tilePlacement("tcgplayer-strip-quickview", t)) })),
        ],
        tcgSearch: tcgplayerSearchUrl(p.name, region, "tcgplayer-strip-quickview"),
      },
      // This very product on TCGplayer, for the "last looked at" bar (components/LastLookedBar.tsx): its own placement.
      look: tcgplayer && offerStock(tcgplayer) === "open" ? { cents: tcgplayer.priceCents, href: tcgplayerAffiliateUrl(tcgplayer.url, region, "looked-tcg") } : null,
      preorder: pre,
      // The price alert button under the rows (2026-11-13): the product page's own alert, with the same id and lowest in-stock store price.
      alert: { site: ALERT_SITE_KEY, id: p.id, cents: here?.lowestPriceCents ?? null, market: r.market },
      // For a quick view opened from a plain link, which knows only the slug.
      name: p.name,
      sub: p.productType,
      // The share message (lib/share-link.ts): the real gap between this region's cheapest and dearest in-stock store.
      share: shareText(p.name, priceGap(stores.filter((o) => offerStock(o) === "open").map((o) => ({ priceCents: o.priceCents, storeName: o.storeName }))), (c) => money(c, r.market)),
      img: p.imageUrl ?? null,
    },
    { headers },
  );
}
