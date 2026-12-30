import { AmazonAccessories } from "@/components/AmazonAccessories";
import { AnswerParts } from "@/components/AnswerLine";
import { productAnswer } from "@/lib/answer-lines";
import { accessoryTopLive } from "@/lib/amazon-accessories";
import { StoreSpotlight } from "@/components/advertise/StoreSpotlight";
import { Flag } from "@/components/Flag";
import { DiscordCta } from "@/components/DiscordCta";
import { TcgplayerCyberBanner } from "@/components/TcgplayerCyberBanner";
import { DISCORD_INVITE, SITE_NAME } from "@/lib/site";
import { barcodeOf, tcgplayerIdOf } from "@/lib/barcodes";
import { gtinLabel } from "@/lib/gtin";
import Link from "@/components/Link";
import { PriceHistoryTwoLine } from "@/components/PriceHistoryTwoLine";
import { FREE_WINDOW } from "@/lib/history-access";
import { storeDaysRecorded } from "@/lib/store-history";
import { PreorderBanner } from "@/components/PreorderBanner";
import { dailySeries, daysOfHistory, KEEP_DAYS, MIN_DAYS, readPriceHistory } from "@/lib/price-history";
import { convertUsd, readTcgHistory, readTcgMarket, TCG_SERIES, tcgMarketCents } from "@/lib/tcg-market";
import { preorderPath } from "@/lib/preorder-guides";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { culledTarget, mergedTarget } from "@/lib/culled";
import { nearestPage, pageForUnknownProduct, pagesHere } from "@/lib/nearest-page";
import { cache } from "react";
import type { Metadata } from "next";
import { Ago } from "@/components/Ago";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Icon } from "@/components/Icon";
import { OutboundLink } from "@/components/OutboundLink";
import { AdPill, EbaySoldLink, hotProductHighlight, isHotReleased, NoPreFooter } from "@/components/Ebay";
import { EbayStrip } from "@/components/EbayStrip";
import { marketplaceOf } from "@/lib/ebay-context";
import { ebayQuery, SoldOutCallout } from "@/components/Marketplaces";
import { OfferTable } from "@/components/OfferTable";
import { XpSeen, XpShow } from "@/components/Xp";
import { BoxSplit } from "@/components/BoxSplit";
import { ChaseCards } from "@/components/ChaseCards";
import { CARDS_HUB, readTop } from "@/lib/cards";
import { QuietAbout, QuietLink, QuietNavChip, type QuietTarget } from "@/components/QuietLinks";
import { TcgAlso } from "@/components/TcgAlso";
import { WeeklyDropsBox } from "@/components/WeeklyDropsBox";
import { weeklyBoxLive } from "@/lib/weekly-box";
import { amazonLiveFor } from "@/lib/amazon-live";
import { amazonCarries } from "@/lib/amazon";
import { ReportPrice } from "@/components/ReportForms";
import { PriceAlert } from "@/components/premium/PriceAlert";
import { CollectorPulse } from "@/components/CollectorPulse";
import { GiveawayStrip } from "@/components/giveaway/GiveawayStrip";
import { RestockAlert } from "@/components/premium/RestockAlert";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import { ProductGrid } from "@/components/ProductGrid";
import { ProductRail } from "@/components/ProductRail";
import { Section } from "@/components/Section";
import { comparisonOption } from "@/lib/comparison-option";
import { BestPriceCard } from "@/components/BestPriceCard";
import { StockPill } from "@/components/StockPill";
import { stockHeadline } from "@/lib/stock";
import { priceGap, shareText } from "@/lib/share-link";
import { ShareButton } from "@/components/ShareButton";
import { VaultAddButton } from "@/components/vault/VaultAddButton";
import { StickyBuyBar } from "@/components/StickyBuyBar";
import { RecentTracker } from "@/components/Recent";
import { ebayLabel, ebayRetailer, ebaySearchUrl, offerLink, REL_SPONSORED, offerRetailer, tcgplayerAffiliateUrl, tcgplayerSearchUrl, TCGPLAYER_RETAILER, type Placement } from "@/lib/affiliate";
import { productAdPlan, soldOutAdPlan } from "@/lib/ebay-ads";
import { ebayFloorFor, rowPacks, tableShape } from "@/lib/ebay-offer-row";
import { productPage, setTcgplayerTiles, tcgplayerTiles, toCard, type ProductCardData } from "@/lib/data";
import { GoesWith, goesWithPicks, gw1Live } from "@/components/GoesWith";
import { InlineAds } from "@/components/InlineAds";
import { dayMonthYear, money, plural, timeAgo } from "@/lib/format";
import { drawablePhoto, thumb } from "@/lib/images";
import { packsFor } from "@/lib/packs";
import { cheapestPerPackByType } from "@/lib/per-pack";
import { openWhere, productDescription, productIntro, quickFacts, releaseChip, valueCheck } from "@/lib/product-copy";
import { guidesFor } from "@/content/guides";
import { toolHref } from "@/content/tools";
import { BOX_TYPE, boxValueHref, hasBoxValue } from "@/lib/box-ev/page-data";
import { openerKind } from "@/lib/box-ev/opener";
import { PackOpener } from "@/components/box-worth/PackOpener";
import { prevNextSet } from "@/lib/hub-copy";
import { setCountsGrouped } from "@/lib/hub-data";
import { TYPE_ABOUT } from "@/lib/type-about";
import { inStockAlternatives, relatedWithFormats, setNeighbours, setSlugsWithPage, titleSiblings, typeNeighbours } from "@/lib/product-data";
import { caseFor } from "@/lib/case-link";
import { caseLineFor } from "@/lib/case-line";
import { detailIndexed, productNoindex } from "@/lib/index-tiers";
import { productFaq } from "@/lib/product-faq";
import { isPreorderSet } from "@/lib/release";
import { regionOrNotFound, REGION_LIST, type Market, type RegionInfo } from "@/lib/regions";
import { RRP_NOTE, usMsrpCents } from "@/lib/rrp";
import { RIFT_REL, riftHistoryHref } from "@/lib/riftcompare";
import { offerStock } from "@/lib/sealed-offers";
import { TYPE_BY_LABEL } from "@/lib/sealed-title";
import { faqJsonLd, jsonLd, pageMeta, productJsonLd, regionAlternates, withMtg } from "@/lib/seo";
import { fitDescription, seoCopy, shortName } from "@/lib/seo-titles";
import { SET_BY_CODE } from "@/lib/sets";
import { shippingCell } from "@/lib/shipping";
import { BlackFridayStrip } from "@/components/BlackFridayStrip";
import { bfStripOn, lowCue, lowCueText } from "@/lib/bf-strip";
import { saleStrip } from "@/lib/black-friday";
import { isoOfDay } from "@/lib/price-history-days";
import { medianDelivered, rankRows } from "@/lib/shipping-rank";
import { RememberSealed } from "@/components/ReturnCard";

// Rendered per request and kept by Vercel's CDN for a day (next.config.js, CDN_PAGES), never ISR: an ISR write
// costs about twenty renders, and the data only changes with a release, which empties the CDN anyway.
export const dynamic = "force-dynamic";

const getPage = cache((slug: string, market: Market) => productPage(slug, market));
// The same-set read (take 40), shared by the title's value check and the page: one query per render.
const getRelated = cache((market: Market, setCode: string, slug: string) => relatedWithFormats(market, setCode, slug));

/**
 * The product in this region. One nothing here lists (no ProductStat row and no
 * offers) goes to its set's page here, and an address the catalogue does not know
 * to the product it names (lib/nearest-page.ts, 2026-12-22; both were 404s). Only
 * an address that names nothing we know is a 404.
 */
async function load(slug: string, r: RegionInfo) {
  const p = await getPage(slug, r.market);
  if (!p) {
    // Its page joined another product's (lib/focus.ts mergedPages): that one, for good, or its set's while nothing here lists it.
    const merged = mergedTarget(slug);
    const q = merged ? await getPage(merged, r.market) : null;
    if (q && (q.stats.some((s) => s.market === r.market) || q.offers.length)) permanentRedirect(`/${r.region}/p/${merged}`);
    if (q) redirect(nearestPage(r.region, q, await pagesHere(r.market)));
    // Culled by the low-traction rule (lib/focus.ts): its type page lists what is left.
    const to = culledTarget(slug, r.region);
    if (to) permanentRedirect(to);
    const near = await pageForUnknownProduct(slug, r);
    if (near) redirect(near);
    notFound();
  }
  const here = p.stats.find((s) => s.market === r.market) ?? null;
  if (!here && !p.offers.length) redirect(nearestPage(r.region, p, await pagesHere(r.market)));
  return { p, here };
}

type Loaded = Awaited<ReturnType<typeof load>>;

/**
 * The value check (lib/product-copy.ts): this product's price per pack against the set's other formats today, from the same-set rows
 * (and this product, as its card would read). Null without a set, a fixed pack count, or an open price.
 */
function valueOf({ p, here }: Loaded, r: RegionInfo, related: ProductCardData[], bestCents: number | null) {
  const type = TYPE_BY_LABEL.get(p.productType);
  const set = p.setCode ? SET_BY_CODE.get(p.setCode) : null;
  const packs = type ? packsFor(type.key, p.setCode, p.name) : null;
  if (!set || !packs || bestCents == null) return null;
  const self: ProductCardData = {
    slug: p.slug,
    name: p.name,
    productType: p.productType,
    setCode: p.setCode,
    imageUrl: p.imageUrl,
    lowestPriceCents: bestCents,
    inStockStores: Math.max(1, here?.inStockStores ?? 0),
    listedStores: here?.listedStores ?? 0,
    marketplaceOpen: here?.marketplaceOpen ?? false,
    medianOpenCents: here?.medianOpenCents ?? null,
    releaseDate: set.releaseDate,
  };
  return valueCheck({
    slug: p.slug,
    productType: p.productType,
    perPack: Math.round(bestCents / packs),
    setName: set.name,
    market: r.market,
    inName: r.inName,
    region: r.region,
    picks: cheapestPerPackByType([self, ...related]),
  });
}

export async function generateMetadata({ params }: { params: { region: string; slug: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const loaded = await load(params.slug, r);
  const { p } = loaded;
  const open = p.offers.filter((o) => offerStock(o) === "open");
  const cheapest = open[0];
  const where = cheapest ? openWhere(open, `${r.adjective} store`) : null;
  const related = p.setCode ? await getRelated(r.market, p.setCode, p.slug) : [];
  const value = valueOf(loaded, r, related, cheapest?.priceCents ?? null);
  const desc = productDescription({
    name: p.name,
    market: r.market,
    adjective: r.adjective,
    cheapestCents: cheapest?.priceCents ?? null,
    where,
    preorder: isPreorderSet(p.setCode),
    value,
  });
  // Thin pages stay reachable but out of the index: fewer than two listings to compare (lib/index-tiers.ts, the rule the sitemap
  // follows too, so the two agree). A noindex page carries no hreflang set either, and the set only names the regional copies that
  // are themselves indexable.
  // NZ, SG and EU product pages are noindex whatever their stock (INDEXED_DETAIL_REGIONS, 2026-11-08). That rule is Google's, so one
  // with enough listings to compare stays open to every other engine (2026-12-22); a thin page is hidden from them all.
  const noindex = !detailIndexed(r.region) || productNoindex(loaded.here, p.productType);
  const path = `/${r.region}/p/${p.slug}`;
  const indexable = REGION_LIST.filter((x) => {
    if (x.region === r.region) return !noindex;
    return detailIndexed(x.region) && !productNoindex(p.stats.find((st) => st.market === x.market), p.productType);
  });
  const image = thumb(p.imageUrl, 1200);
  // The set's other products: a short title another product of the region shares keeps the words that tell this one apart.
  const siblings = await titleSiblings(r.market, p.setCode ?? null);
  const title = seoCopy.productTitle({ name: p.name, market: r.market, inName: r.inName, cheapestCents: cheapest?.priceCents ?? null, productType: p.productType, setCode: p.setCode }, siblings.here, siblings.all);
  const plainTitle = typeof title === "string" ? title : title.absolute;
  const meta = pageMeta({
    title: plainTitle,
    description: fitDescription(desc, desc.replace(p.name, shortName(p.name, 60))),
    path,
    alternates: noindex ? undefined : regionAlternates(r.region, `/p/${p.slug}`, indexable),
    image,
    noindex: noindex && !productNoindex(loaded.here, p.productType) ? "google" : noindex,
  });
  // The product's own tags through `other` (Next's openGraph union has no
  // product type): og:type and the price a crawler can quote. Next 14 writes
  // `other` as <meta name=…>, not property=, so the standard og:type=website
  // stays as well. Shopify's CDN scales to the width asked for and keeps the
  // aspect ratio, so only the width is known; TCGplayer's renditions are square.
  const square = image?.includes("tcgplayer-cdn.tcgplayer.com");
  const gap = priceGap(open.filter((o) => !o.marketplace).map((o) => ({ priceCents: o.priceCents, storeName: o.storeName })));
  return {
    ...meta,
    // " | MTG Compare" only where the whole title still fits in 65 characters (title.absolute otherwise)
    title,
    // The share card (app/og/p/[region]/[slug]) whenever there is a photo or a real price gap: since 2026-12-09 (owner: Reddit
    // thumbnails must show the product) it draws the product's own photo with the cheapest in-stock store price (lib/og/photo-card.tsx).
    openGraph: {
      ...meta.openGraph,
      ...(gap || drawablePhoto(p.imageUrl)
        ? { images: [{ url: `/og/p/${r.region}/${p.slug}`, width: 1200, height: 630, alt: gap ? `${p.name}: ${shareText(p.name, gap, (c) => money(c, r.market))}` : p.name }] }
        : image
          ? { images: [{ url: image, width: 1200, ...(square ? { height: 1200 } : {}), alt: p.name }] }
          : {}),
    },
    ...(gap || drawablePhoto(p.imageUrl) ? { twitter: { card: "summary_large_image", images: [`/og/p/${r.region}/${p.slug}`] } } : {}),
    other: {
      "og:type": "product",
      ...(cheapest ? { "product:price:amount": (cheapest.priceCents / 100).toFixed(2), "product:price:currency": r.currency } : {}),
    },
  };
}

// A 1×1 transparent GIF: the <source> a <picture> uses where its image is not shown (the big photo on a phone, the thumbnail on a
// desktop), so each screen downloads only the photo it shows.
const NOTHING = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export default async function ProductPage({ params }: { params: { region: string; slug: string } }) {
  const r = regionOrNotFound(params.region);
  const loaded = await load(params.slug, r);
  const { p, here } = loaded;

  const set = p.setCode ? SET_BY_CODE.get(p.setCode) : null;
  const type = TYPE_BY_LABEL.get(p.productType);
  const pre = isPreorderSet(p.setCode);
  const now = Date.now();
  const open = p.offers.filter((o) => offerStock(o, now) === "open");
  const best = open[0] ?? null;
  // The split card's price (lib/box-split.ts): the cheapest in-stock STORE, never a marketplace row.
  const splitStore = open.find((o) => !o.marketplace) ?? null;
  const topPicks = accessoryTopLive();
  const bestLink = best ? offerLink(best.store, best.url, r.region, "product-best") : null;
  // "Price + shipping" (the table's switch): the in-stock offer cheapest with its cheapest measured shipping, for the best-price card.
  // Null when no in-stock store has a measurement (the card then stays the price card in either ranking).
  const shipRows = open.map((o) => ({ o, open: true, cents: o.priceCents, ship: o.marketplace ? null : shippingCell(o.store, r.market, o.priceCents, (c) => money(c, r.market)) }));
  const byTotal = rankRows(shipRows, "total")[0];
  // The median on the SAME basis as the "Price + shipping" headline (Reddit feedback, 2026-12-21): the in-stock stores whose shipping
  // is measured, by price + their cheapest measured shipping. Stores with unknown shipping are left out, never counted as free.
  const deliveredMedian = medianDelivered(shipRows.filter((x) => !x.o.marketplace));
  const totalBest = byTotal?.ship ? byTotal : null;
  const totalLink = totalBest ? offerLink(totalBest.o.store, totalBest.o.url, r.region, "product-best") : null;
  // The cheapest store's measured shipping, the best-price card's own shipping line.
  const bestShip = best && !best.marketplace ? shippingCell(best.store, r.market, best.priceCents, (c) => money(c, r.market)) : null;
  const stores = p.offers.filter((o) => !o.marketplace);
  // When the newest listing on this page was read (the page's "Prices checked" line).
  const newestCheck = p.offers.reduce<string | null>((m, o) => (m == null || o.lastSeen > m ? o.lastSeen : m), null);
  const openStores = open.filter((o) => !o.marketplace).length;
  const tcgOpen = open.some((o) => o.marketplace);
  // Headings name the buyer's choice (owner, 2026-11-30): "Where to buy it now" while something is open, the plain count when all is sold out.
  const lead = open.length ? (pre ? "Where to pre-order it now: " : "Where to buy it now: ") : "Prices at ";
  const tableTitle = !p.offers.length
    ? `Not listed in ${r.name} yet`
    : stores.length
      ? `${lead}${plural(stores.length, "store")}${stores.length < p.offers.length ? " + TCGplayer" : ""} in ${r.name}`
      : `${lead.replace(/at $/, "on ")}TCGplayer in ${r.name}`;
  // TCGplayer: in the US one of the offers; elsewhere the separate US$ offer.
  const tcgplayer = p.offers.find((o) => o.marketplace) ?? p.usMarketplace;
  // TCGplayer's id and barcode for this product (lib/barcodes.ts): Quick facts and the Product markup.
  const tcgId = tcgplayerIdOf(tcgplayer?.url);
  const barcode = barcodeOf(tcgId);
  // The same-set read, all of it (take 40): the value check reads every format.
  const related = p.setCode ? await getRelated(r.market, p.setCode, p.slug) : [];
  // Eight of them: the ones after this product in the set's own order (setNeighbours), so a big set's pages link every product.
  const grid = set ? setNeighbours(related, toCard({ ...(here ?? { lowestPriceCents: null, inStockStores: 0, listedStores: 0, marketplaceOpen: false, medianOpenCents: null }), product: { slug: p.slug, name: p.name, productType: p.productType, setCode: p.setCode, imageUrl: p.imageUrl } })) : [];
  // The TCGplayer strip's tiles (2026-10-28): this set's products on TCGplayer, topped up with the newest sets', never this product.
  const tcgTiles = await setTcgplayerTiles(p.setCode, p.slug).catch(() => []);
  // gw1 (components/GoesWith.tsx, lib/xp.ts): this set's other products in stock on TCGplayer, cases first, for "Goes with this".
  const goesWith = set && gw1Live() ? goesWithPicks(await tcgplayerTiles({ setCode: p.setCode!, exclude: p.slug, take: 12 }).catch(() => []), p.slug) : [];
  const goesWithLinkable = goesWith.length ? await setSlugsWithPage(r.market, p.setCode!) : null;
  const chaseCards = p.setCode ? readTop().bySealed[p.setCode] ?? [] : [];
  // In-stock products of the type: "In stock instead" on a sold-out page, "More <type> in <region>" on an in-stock one with no set.
  // The page's one new read (LIMIT 4; the headline types' cheapest when the type has none open). Sold out: the cheapest in stock, same
  // set first. In stock with no set: its four neighbours in the type's name order (typeNeighbours), so these pages link each other
  // instead of all linking the same four.
  const alternatives = !best ? await inStockAlternatives(r.market, p.productType, p.setCode, p.slug) : !p.setCode ? await typeNeighbours(r.market, p.productType, p) : [];
  const option = comparisonOption(p, related, best ? [] : alternatives);
  const optionLink = option && (
    <Link href={`/${r.region}/p/${option.slug}`} prefetch={false}
      className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm transition-colors hover:border-open focus-visible:outline-offset-4">
      <span className="min-w-0">
        <span className="block text-xs text-muted">{p.setCode && option.setCode === p.setCode ? "Compare another product from this set" : "Compare another product"}</span>
        <span className="font-semibold underline decoration-open/50 underline-offset-2">{option.name}</span>
      </span>
      <span className="shrink-0 text-right font-semibold tabular-nums">
        <span className="block text-xs font-normal text-muted">From</span>
        {money(option.lowestPriceCents, r.market)} <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
  // "Buying several? The case" (lib/case-link.ts, 2026-12-17): the same set's case page, when this is a play or collector box or a
  // bundle and the case is buyable here. A case order through its paid rows earns what 6 box orders do; no new read.
  const sameSetCase = caseFor(p, related);
  // cm1 (lib/case-line.ts, 2-15 Jan 2027): the same case at TCGplayer, a line under the paid rows for the test's "line" arm.
  const caseLine = pre ? null : await caseLineFor(p, related, r.region);
  const caseLink = sameSetCase && (
    <Link href={`/${r.region}/p/${sameSetCase.slug}`} prefetch={false} data-case-link=""
      className="mt-3 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm transition-colors hover:border-open focus-visible:outline-offset-4">
      <span className="min-w-0">
        <span className="block text-xs text-muted">Buying several? Compare the sealed case</span>
        <span className="font-semibold underline decoration-open/50 underline-offset-2">{sameSetCase.name}</span>
      </span>
      <span className="shrink-0 text-right font-semibold tabular-nums">
        <span className="block text-xs font-normal text-muted">From</span>
        {money(sameSetCase.lowestPriceCents!, r.market)} <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
  const elsewhere = REGION_LIST.filter((x) => x.region !== r.region)
    .map((x) => ({ x, s: p.stats.find((s) => s.market === x.market) }))
    .filter((e) => !!e.s); // a stat row exists only where a store or TCGplayer lists it

  // eBay units on this page (components/Ebay.tsx, Marketplaces.tsx, EbayStrip.tsx), one per phone screen at most:
  //   • IN STOCK: the marketplace panel under the best-price card (the first-screen unit; its eBay row shows the product's own new
  //     listing when the card does not), then the product's own listings as an image strip after the price table and the facts, where
  //     that is a screen below the panel, else at the bottom of the page in place of the pre-footer strip (productAdPlan).
  //   • SOLD OUT: the callout's eBay box (the first-screen unit: the search, or the product's own new listing with its price), then the
  //     strip after the table and the in-stock alternatives, or at the bottom, at least GAP below the box (soldOutAdPlan).
  //   Both plans also keep the units under a quarter of the page (the collapsed table makes pages shorter): often that means no
  //   pre-footer strip on a product page now.
  //   • The phone buy bar (StickyBuyBar) repeats the top of the page and hides whenever any of these is in view.
  // EVERY product asks for its own listings: the daily catalogue sweep (lib/ebay-sweep.ts) gives an item feed to every product it finds on
  // eBay; where it found fewer than two, the route answers with the type's listings, then (for box-class types only) generic sealed.
  // The table's pinned TCGplayer row is one of the offers in the US; elsewhere (its US$ offer, or a search) one row more.
  const tcgExtra = p.offers.length > 0 && !p.offers.some((o) => o.marketplace) ? 1 : 0;
  const shape = tableShape(p.offers.length + tcgExtra, open.length + tcgExtra, p.offers.length > 0);
  const stripContext = `item:${p.slug}`;
  // The eBay row of the price table skips a listing outside a price band measured from the cheapest store price and TCGplayer's market price
  // (lib/ebay-offer-row.ts ebayFloorFor), when the store prices are in the eBay site's currency (not NZ or SG, served the AU and US sites):
  // too cheap, it is a part of the product or a single card; too dear, several of it. The
  // price is the cheapest IN-STOCK store's, the rows the listing is ranked among (a sold-out or stale price can be far below what the
  // product sells for now); any store's when none is in stock.
  const cheapestCents = best?.priceCents ?? p.offers.reduce<number | null>((m, o) => (m == null || o.priceCents < m ? o.priceCents : m), null);
  // NZ and SG are served the AU and US sites, in A$ and US$: their eBay listings are never compared with the stores' prices.
  const ebayComparable = marketplaceOf(r.region).currency === r.currency;
  // The eBay listing may be the best price (BestPriceCard, the table's badge) where it is comparable and the product is not a pre-order:
  // an eBay listing of an unreleased product is a seller's pre-sale. The same rule decides where an eBay PRICE may show at all (the
  // panel's row, the sold-out box, the buy bar): elsewhere they stay eBay searches.
  const ebayBest = ebayComparable && !pre;
  const ebayFloor = ebayComparable ? ebayFloorFor(cheapestCents, r.currency, here?.medianOpenCents, here?.inStockStores ?? 0, tcgMarketCents(p.slug, r.currency)) : null;
  // Price signals beside the best price, each a fact about the current listings: per pack (when the product line fixes a pack count),
  // the median of the in-stock stores (from ProductStat, null under two stores), and in the US TPCi's published MSRP. Nothing is history.
  const packs = type ? packsFor(type.key, p.setCode, p.name) : null;
  const median = here?.medianOpenCents ?? null;
  const medianStores = here?.inStockStores ?? 0;
  const msrp = r.market === "US" && type ? usMsrpCents(type.key, p.setCode) : null;
  // The table's eBay pick, for every other place that may show the same listing (the panel, the sold-out box, the buy bar): the same
  // arguments, so the same single request.
  // TCGplayer's in-stock offer here (the US: one of the offers, in US$), tagged, for the buy bar test's "paid" arm (lib/bar-test.ts).
  const tcgOpenOffer = open.find((o) => o.marketplace) ?? null;
  const tcgBarLink = tcgOpenOffer ? offerLink(tcgOpenOffer.store, tcgOpenOffer.url, r.region, "product-sticky") : null;
  const barTcg =
    tcgOpenOffer && tcgBarLink?.sponsored ? { cents: tcgOpenOffer.priceCents, href: tcgBarLink.href, rel: tcgBarLink.rel, retailer: offerRetailer(tcgOpenOffer.store, tcgOpenOffer.storeName, r.market) } : null;
  // The test kit's r1 (lib/xp.ts): TCGplayer's own in-stock offer, tagged for its line, only where the best price is a store that pays nothing.
  const tcgAlsoLink = tcgOpenOffer && best && !best.marketplace && !(bestLink?.sponsored) ? offerLink(tcgOpenOffer.store, tcgOpenOffer.url, r.region, "product-tcg-also") : null;
  const tcgAlso =
    tcgOpenOffer && tcgAlsoLink?.sponsored ? { cents: tcgOpenOffer.priceCents, href: tcgAlsoLink.href, retailer: offerRetailer(tcgOpenOffer.store, tcgOpenOffer.storeName, r.market) } : null;
  const ebayPick = ebayBest ? { slug: p.slug, floor: ebayFloor, packs: rowPacks(type?.key, packs) } : null;
  // A product of one of the owner's hot sets (lib/popular.ts: 30th Celebration first), once the set is out: the strip carries the
  // highlighted "Shop <product> on eBay" button. Where the strip goes is the plan's call as for any product.
  const hot = isHotReleased(p.setCode);
  const ebayQ = ebayQuery(p.name, tcgplayer);
  // The test kit's q1 (lib/xp.ts, 15-29 Dec 2026): quiet paid text links. TCGplayer's own page for the product when we know it (tagged),
  // else its tagged search; eBay's tagged search. One placement per spot, so each spot's clicks can be told apart.
  const quietTcg = (placement: Placement): QuietTarget => {
    if (tcgplayer?.url) {
      const href = tcgplayerAffiliateUrl(tcgplayer.url, r.region, placement);
      if (href !== tcgplayer.url) return { href, retailer: TCGPLAYER_RETAILER };
    }
    return { href: tcgplayerSearchUrl(p.name, r.region, placement), retailer: TCGPLAYER_RETAILER };
  };
  const quietEbay = (placement: Placement): QuietTarget => ({ href: ebaySearchUrl(p.name, r.region, placement), retailer: ebayRetailer(r.region) });

  const plan = best
    ? productAdPlan({ offerRows: shape.visible - 1, summaries: shape.summaries, elsewhere: elsewhere.length, related: grid.length, rail: p.setCode ? 0 : alternatives.length })
    : null;
  const soldPlan = best ? null : soldOutAdPlan({ visibleRows: shape.visible, summaries: shape.summaries, alternatives: alternatives.length, elsewhere: elsewhere.length, related: grid.length });
  const stripAt: "table" | "bottom" | null = plan ? (plan.tableGroup ? "table" : plan.preFooter ? "bottom" : null) : soldPlan!.strip;
  const preFooter = plan ? plan.preFooter : soldPlan!.preFooter;
  const strip = stripAt && (
    <EbayStrip
      region={r.region}
      context={stripContext}
      placement={best ? "listings-product" : "listings-product-soldout"}
      className="mt-14"
      headings={{ item: `${p.name} on eBay`, type: type ? `${type.plural} on eBay` : undefined, sealed: "Sealed Magic on eBay" }}
      search={{ kind: "sealed", query: ebayQ, label: "Search this product on eBay" }}
      highlight={hot ? hotProductHighlight(p.name, ebayQ) : undefined}
    />
  );

  const value = valueOf(loaded, r, related, best?.priceCents ?? null);
  const facts = quickFacts({
    market: r.market,
    inName: r.inName,
    adjective: r.adjective,
    packs: packs,
    release: set ? { date: set.releaseDate, preorder: pre } : null,
    cheapest: best ? { cents: best.priceCents, storeName: best.storeName, marketplace: best.marketplace, lastSeen: best.lastSeen } : null,
    openStores,
    storeCount: stores.length,
    tcgOpen,
    msrp,
    elsewhere: elsewhere.map(({ x, s }) => ({ region: x.region, name: x.inName.replace(/^the /, ""), flag: x.flag, inName: x.inName, market: x.market, lowestPriceCents: s!.lowestPriceCents, open: s!.inStockStores > 0 || s!.marketplaceOpen })),
  });
  // The codes people search by (owner, 2026-11-18): the box's barcode and TCGplayer's id, short facts before the long ones.
  const idFacts = [
    ...(barcode ? [{ term: `Barcode (${gtinLabel(barcode)})`, text: barcode, short: true }] : []),
    ...(tcgId ? [{ term: "TCGplayer ID", text: String(tcgId), short: true }] : []),
  ];
  facts.splice(facts.findIndex((f) => !f.short) === -1 ? facts.length : facts.findIndex((f) => !f.short), 0, ...idFacts);
  // The explanations that used to sit under the card, now first in the table's "How these prices work".
  const notes = [
    p.offers.some((o) => o.marketplace)
      ? "Prices exclude shipping (each row shows the store’s measured shipping where we have it). TCGplayer’s is one seller’s listing when we last checked; check it, or the store, before you buy."
      : "Store prices exclude shipping (each row shows the store’s measured shipping where we have it); check the store before you buy.",
    ...(packs != null ? ["Per-pack prices are the listed price divided by the packs the product holds."] : []),
    ...(msrp != null ? [RRP_NOTE] : []),
  ];

  const ld = open.length
    ? productJsonLd({
        name: p.name,
        path: `/${r.region}/p/${p.slug}`,
        image: p.imageUrl,
        productType: p.productType,
        setName: set?.name,
        currency: r.currency,
        lowCents: open[0].priceCents,
        highCents: open[open.length - 1].priceCents,
        offerCount: open.length,
        preorder: pre,
        tcgplayerId: tcgId,
        barcode,
        // the value check's own sentence when it is about this product; else the page's description (facts only, never eBay's)
        description:
          value && !value.href
            ? `${value.text}.`
            : productDescription({ name: p.name, market: r.market, adjective: r.adjective, cheapestCents: open[0].priceCents, where: openWhere(open, `${r.adjective} store`), preorder: pre, value: null }),
      })
    : null;

  const heading = withMtg(p.name);
  const tcgSeller = open.find((o) => o.marketplace);
  const answer = productAnswer(r, {
    heading,
    pre,
    store: splitStore && { name: splitStore.storeName, cents: splitStore.priceCents, seen: splitStore.lastSeen },
    tcgplayer: tcgSeller ? { cents: tcgSeller.priceCents, seen: tcgSeller.lastSeen } : null,
    open: openStores,
    listed: stores.length,
  });
  // The daily price history (lib/price-history.ts): a chart once the product has MIN_DAYS of snapshots here, nothing before.
  const history = readPriceHistory();
  const historyDays = history && daysOfHistory(history, r.market, p.slug) >= MIN_DAYS ? dailySeries(history, r.market, p.slug, 90) : [];
  // The chart gets the free 7 days only (owner, 2026-12-30; lib/history-access.ts): the page is one copy for everybody.
  const chartDays = historyDays.length >= MIN_DAYS && history ? dailySeries(history, r.market, p.slug, KEEP_DAYS) : [];
  // TCGplayer's market price, converted to the region's currency (lib/tcg-market.ts): the chart's dashed line, never a price row.
  const tcgHistory = readTcgHistory();
  const tcgFx = readTcgMarket()?.fx;
  const tcgDays = tcgHistory ? dailySeries(tcgHistory, TCG_SERIES, p.slug, KEEP_DAYS).map((v) => ({ ...v, cents: convertUsd(v.cents, r.currency, tcgFx) })) : [];
  const showHistory = historyDays.length >= MIN_DAYS || tcgDays.filter((v) => v.cents != null).length >= MIN_DAYS;
  // Questions answered from the page's own data (lib/product-faq.ts): stock here, per pack, the last 30 days of snapshots, the other regions.
  const faq = productFaq({
    heading,
    market: r.market,
    inName: r.inName,
    adjective: r.adjective,
    preorder: pre,
    // The page's own counts, as in its first line and its table: the stats row leaves out stores not read lately (123 against 117).
    here: loaded.here && { ...loaded.here, inStockStores: openStores, listedStores: stores.length },
    cheapest: best ? { cents: best.priceCents, storeName: best.storeName, marketplace: best.marketplace } : null,
    packs,
    history: historyDays,
    elsewhere: elsewhere.map(({ x, s }) => ({ name: x.name, market: x.market, inStockStores: s!.inStockStores, marketplaceOpen: s!.marketplaceOpen, lowestPriceCents: s!.lowestPriceCents })),
    setName: set?.name ?? null,
    value,
  });
  const riftHref = riftHistoryHref({ imageUrl: p.imageUrl, setReleaseDate: set?.releaseDate, productType: p.productType, name: p.name });
  const typeLink = type ? { href: `/${r.region}/type/${type.slug}`, label: `See ${type.plural} in stock in ${r.inName}` } : { href: `/${r.region}/sealed`, label: `See sealed products in stock in ${r.inName}` };
  const chip = "rounded-full bg-raised px-2.5 py-1 text-xs font-semibold leading-4 text-muted";
  const img = p.imageUrl ? { big: thumb(p.imageUrl, 900)!, small: thumb(p.imageUrl, 240)! } : null;
  // "About" (SEO release, 2026-10-21): the page's own words under the facts, and where to go next: the set, its neighbours, the type,
  // the guides about this type, and the tools. All internal links, all pure (no read).
  const intro = productIntro({
    name: p.name,
    productType: p.productType,
    about: type ? TYPE_ABOUT[type.slug] ?? null : null,
    set: set ? { name: set.name, series: set.series, releaseDate: set.releaseDate } : null,
    preorder: pre,
    packs,
    market: r.market,
    inName: r.inName,
    adjective: r.adjective,
    cheapest: best ? { cents: best.priceCents, storeName: best.storeName, marketplace: best.marketplace } : null,
    medianCents: median,
    openStores,
    storeCount: stores.length,
    elsewhere: elsewhere.length,
  });
  const listedSets = set ? await setCountsGrouped(r.market) : null;
  const { prev: prevSet, next: nextSet } = set ? prevNextSet(set.code, (c) => (listedSets?.get(c)?.products ?? 0) > 0) : { prev: null, next: null };
  const aboutGuides = guidesFor(r.region)
    .filter((g) => type && g.topic.types?.includes(type.key))
    .slice(0, 3);
  const hub = pre && set ? preorderPath(r.region, set.code) : null;
  // Box worth (lib/box-ev): a Play or Collector Booster Box of a set with Wizards' published odds links to what it opens to.
  const boxKind = set && hasBoxValue(set.code) ? (p.productType === BOX_TYPE.play ? "play" : p.productType === BOX_TYPE.collector ? "collector" : null) : null;
  // The pack opener (test p1, lib/xp.ts): a Play or Collector booster product (box, pack or case) of a set with published odds.
  const openKind = set && hasBoxValue(set.code) ? openerKind(p.productType) : null;
  const explore = [
    ...(boxKind && set ? [{ href: boxValueHref(r.region, set.slug, boxKind), label: `Is this box worth opening?` }] : []),
    ...(hub && set ? [{ href: hub, label: `${set.name} pre-orders, store by store` }] : []),
    ...(set ? [{ href: `/${r.region}/sets/${set.slug}`, label: `All ${set.name} sealed` }] : []),
    ...(prevSet ? [{ href: `/${r.region}/sets/${prevSet.slug}`, label: prevSet.name }] : []),
    ...(nextSet ? [{ href: `/${r.region}/sets/${nextSet.slug}`, label: nextSet.name }] : []),
    { href: typeLink.href, label: type ? `${type.plural} in ${r.inName}` : `Sealed in ${r.inName}` },
    { href: `/${r.region}/deals`, label: `Deals in ${r.inName}` },
    ...aboutGuides.map((g) => ({ href: `/${r.region}/guides/${g.slug}`, label: g.title })),
    ...(packs ? [{ href: `/${r.region}/cheapest-packs#pack-budget`, label: "Find packs by budget" }] : []),
    { href: toolHref(r.region, "value-checker"), label: "Value checker" },
    { href: toolHref(r.region, "selling-fee-calculator"), label: "Selling-fee calculator" },
  ];

  // The Black Friday strip (lib/bf-strip.ts, 2026-11-19): facts this page already holds, under the best price, through 1 Dec.
  const today = new Date(now).toISOString().slice(0, 10);
  const sale = saleStrip(today);
  const bf =
    best && sale && bfStripOn(today)
      ? (() => {
          const ship = best.marketplace ? null : shippingCell(best.store, r.market, best.priceCents, (c) => money(c, r.market));
          const days = history ? dailySeries(history, r.market, p.slug, 90).map((d) => ({ day: isoOfDay(d.day), cents: d.cents })) : [];
          const cue = lowCue(days, here && (here.inStockStores > 0 || here.marketplaceOpen) ? here.lowestPriceCents : null, today);
          return {
            label: sale.name,
            cheapest: `${money(best.priceCents, r.market)} ${best.marketplace ? "on" : "at"} ${best.storeName}`,
            shipping: ship?.text ?? null,
            checked: best.lastSeen ?? null,
            checkedInitial: best.lastSeen ? timeAgo(best.lastSeen, now) : "",
            preorder: pre && set ? releaseChip(set.releaseDate, true) : null,
            cue: cue ? { text: lowCueText(cue, (c) => money(c, r.market), today), lowest: cue.kind === "lowest" } : null,
            tcgplayerHref: tcgplayerSearchUrl(p.name, r.region, "tcgplayer-bf-strip"),
          };
        })()
      : null;

  // "Quick facts": the value check, then short facts side by side, then the cheapest offer, the stock, and the other regions as links.
  // In stock it comes before the strip (between the panel and it); sold out, after it (the order the brief sets: strip, other regions).
  const factsCard = (
    <section id="facts" aria-labelledby="facts-h" className="mt-14">
      <div className="card overflow-hidden">
        <h2 id="facts-h" className="eyebrow border-b border-line bg-raised px-5 py-2.5 sm:px-6">
          Quick facts
        </h2>
        {value && (
          <p className="flex gap-2.5 border-b border-line px-5 py-3.5 text-sm leading-6 sm:px-6">
            <Icon name="tag" size={16} className="mt-1 shrink-0 text-open" />
            <span>
              <b className="font-semibold text-open">Value check: </b>
              {value.href ? (
                <Link href={value.href} prefetch={false} className="font-semibold underline decoration-open/50 underline-offset-2 hover:decoration-open">
                  {value.text} →
                </Link>
              ) : (
                <>{value.text}.</>
              )}
            </span>
          </p>
        )}
        <dl className="grid grid-cols-3 gap-x-4 gap-y-3.5 p-5 sm:gap-x-6 sm:p-6">
          {facts.map((f) => (
            <div key={f.term} className={f.short ? "min-w-0" : "col-span-full min-w-0"}>
              <dt className="text-xs text-muted">{f.term}</dt>
              <dd className="mt-0.5 text-sm font-medium leading-5">
                {f.regions ? (
                  // one set of classes on the list for its six tiles (a tile: the flag, the region, its from-price)
                  <ul className="mt-1.5 grid grid-cols-2 gap-2 font-normal sm:grid-cols-3 lg:grid-cols-6 [&_a:hover]:border-ink/30 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center [&_a]:gap-2 [&_a]:rounded-lg [&_a]:border [&_a]:border-line [&_a]:px-3 [&_a]:py-1.5 [&_b]:block [&_b]:truncate [&_b]:font-medium [&_small]:block [&_small]:truncate [&_small]:text-xs [&_small]:text-muted">
                    {f.regions.map((g) => (
                      <li key={g.region} className="min-w-0">
                        <Link href={`/${g.region}/p/${p.slug}`} prefetch={false}>
                          <Flag code={g.region} />
                          <span className="min-w-0">
                            <b>{g.name}</b>
                            <small className="tabular">{g.text}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <>
                    {f.text}
                    {f.checked && (
                      <>
                        {" "}
                        <Ago iso={f.checked} initial={timeAgo(f.checked, now)} />
                      </>
                    )}
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <XpShow id="q1" arm="on">
          <p className="border-t border-line px-5 py-3 text-sm leading-6 text-muted sm:px-6" data-quiet="facts">
            Also listed on{" "}
            <QuietLink to={quietTcg("quiet-facts")} placement="quiet-facts">
              TCGplayer
            </QuietLink>{" "}
            and{" "}
            <QuietLink to={quietEbay("quiet-facts")} placement="quiet-facts">
              eBay
            </QuietLink>
          </p>
        </XpShow>
      </div>
    </section>
  );

  return (
    <div className="page pb-8 pt-4 sm:pt-8">
      {/* Boxes and cases W4 step 2: remembered in this browser for the return card (lib/bx-last.ts). */}
      <RememberSealed slug={p.slug} name={p.name} href={`/${r.region}/p/${p.slug}`} img={thumb(p.imageUrl, 200)} />
      {!preFooter && <NoPreFooter />}
      <Breadcrumbs
        items={[
          { href: `/${r.region}`, label: r.name },
          ...(type ? [{ href: `/${r.region}/type/${type.slug}`, label: type.plural }] : []),
          ...(set ? [{ href: `/${r.region}/sets/${set.slug}`, label: set.name }] : []),
          { label: p.name },
        ]}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
        {/* The big photo: desktops only (a phone gets the thumbnail beside the name, so the price is in the first screen). */}
        {/* On the paper plate, as the phone's thumbnail and every product card (design system v2): a store photo's white ground
            blends in instead of sitting as a white box in a dark square (design pass 2026-12-16, DexCompare's markup). */}
        <div className="plate pp-photo relative hidden aspect-square items-center justify-center !rounded-2xl lg:sticky lg:top-[calc(var(--hdr)+1.5rem)] lg:flex">
          {img ? (
            <picture>
              <source media="(max-width: 1023.98px)" srcSet={NOTHING} />
              <img src={img.big} alt={p.name} width={900} height={900} fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-contain p-8 mix-blend-multiply" />
            </picture>
          ) : (
            <span className="font-display text-2xl font-bold text-[#5c606c]">{p.productType}</span>
          )}
        </div>

        <div className="min-w-0">
          <div className="ph-top flex items-start gap-4">
            {img && (
              <div className="plate pp-photo flex h-28 w-28 shrink-0 items-center justify-center p-1.5 lg:hidden">
                <picture>
                  <source media="(min-width: 1024px)" srcSet={NOTHING} />
                  <img src={img.small} alt={p.name} width={100} height={100} fetchPriority="high" decoding="async" className="h-[100px] w-[100px] object-contain" />
                </picture>
              </div>
            )}
            <div className="ph-body min-w-0 flex-1">
              <div className="ph-facts flex flex-wrap items-center gap-1.5">
                <span className={chip}>{p.productType}</span>
                {set && (
                  <Link
                    href={`/${r.region}/sets/${set.slug}`}
                    prefetch={false}
                    className={`${chip} relative hover:text-ink after:absolute after:-inset-x-0.5 after:-inset-y-2 after:content-['']`}
                  >
                    <span className="hidden sm:inline">{set.series} · </span>
                    {set.name}
                  </Link>
                )}
                {set && <span className={pre ? "rounded-full bg-pre-soft px-2.5 py-1 text-xs font-semibold leading-4 text-pre" : chip}>{releaseChip(set.releaseDate, pre)}</span>}
                {packs != null && <span className={`${chip} hidden sm:inline`}>{plural(packs, "booster pack")}</span>}
              </div>
              <div className="ph-name mt-2">
                <ShareButton title={heading} path={`/${r.region}/p/${p.slug}`} kind="product" deal={`/${r.region}/deals`} text={shareText(heading, priceGap(open.filter((o) => !o.marketplace).map((o) => ({ priceCents: o.priceCents, storeName: o.storeName }))), (c) => money(c, r.market))} className="float-right -mt-1 ml-2" />
                <h1 className="text-balance font-display text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl">{heading}</h1>
              </div>
              {/* One plain sentence an answer engine can quote, straight after the name (lib/answer-lines.ts productAnswer): the cheapest
                  store, the day it was read, TCGplayer's price when that is lower, and how many stores have it. */}
              {answer.length > 0 && (
                <p className="mt-1 text-sm text-muted" data-answer="">
                  <AnswerParts parts={answer} />
                </p>
              )}
            </div>
          </div>

          {best && bestLink ? (
            <>
              {/* Phones: the best price, its store and one button on the first screen, as DexCompare has had since 2026-12-11 (Bill,
                  2026-12-22: "put the customer first"). The same store, link and click as the card's button; the sticky bar watches it. */}
              <div id="best-phone" className="card mt-3 flex items-center justify-between gap-3 p-3 lg:hidden" data-phone-best="">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-muted">{pre ? "Best pre-order price" : best.marketplace ? "Best price" : "Best store price"}</div>
                  <div className="font-display text-xl font-bold text-ink">
                    {money(best.priceCents, r.market)} <span className="whitespace-nowrap font-sans text-xs font-normal text-muted">before shipping</span>
                  </div>
                  <div className="truncate text-xs text-muted">
                    {best.marketplace ? "on" : "at"} {best.storeName}
                  </div>
                </div>
                <OutboundLink href={bestLink.href} rel={bestLink.rel} retailer={offerRetailer(best.store, best.storeName, r.market)} placement="product-best" className="btn-primary min-h-11 shrink-0 px-5 text-sm">
                  {best.marketplace ? `Buy on ${best.storeName}` : <>Go to store<span className="sr-only"> ({best.storeName})</span></>} <span aria-hidden="true">↗</span>
                </OutboundLink>
              </div>
              {/* The best price: the cheapest store's, or the product's eBay listing when that is cheaper (BestPriceCard, in the browser). */}
              <div id="best" className="mt-4 hidden lg:block" data-phone-folds-into-rows="">
                <BestPriceCard
                  region={r.region}
                  market={r.market}
                  adjective={r.adjective}
                  preorder={pre}
                  store={{
                    cents: best.priceCents,
                    where: `${best.marketplace ? "on" : "at"} ${best.storeName}`,
                    marketplace: best.marketplace,
                    href: bestLink.href,
                    rel: bestLink.rel,
                    sponsored: bestLink.sponsored,
                    retailer: offerRetailer(best.store, best.storeName, r.market),
                    button: best.marketplace ? `Buy on ${best.storeName}` : g1Label("Buy at", best.storeName),
                    checked: best.lastSeen,
                  }}
                  packs={packs}
                  median={median}
                  medianStores={medianStores}
                  msrp={msrp}
                  openStores={openStores}
                  storeCount={stores.length}
                  tcgOpen={tcgOpen}
                  openCount={open.length}
                  highestOpenCents={open[open.length - 1].priceCents}
                  ebay={ebayBest ? { slug: p.slug, floor: ebayFloor, packs: rowPacks(type?.key, packs), query: ebayQ } : null}
                  ship={bestShip ? { text: bestShip.text, title: bestShip.title } : null}
                  total={
                    totalBest && totalLink
                      ? {
                          store: {
                            cents: totalBest.o.priceCents,
                            where: `at ${totalBest.o.storeName}`,
                            marketplace: false,
                            href: totalLink.href,
                            rel: totalLink.rel,
                            sponsored: totalLink.sponsored,
                            retailer: offerRetailer(totalBest.o.store, totalBest.o.storeName, r.market),
                            button: g1Label("Buy at", totalBest.o.storeName),
                            checked: totalBest.o.lastSeen,
                          },
                          shipCents: totalBest.ship!.min,
                          shipText: totalBest.ship!.text,
                          shipTitle: totalBest.ship!.title,
                          median: deliveredMedian?.cents ?? null,
                          medianStores: deliveredMedian?.stores ?? 0,
                        }
                      : null
                  }
                />
              </div>
              {/* The test kit's r1: "Also on TCGplayer" (Ad) when the best price is a store that pays nothing (components/TcgAlso.tsx). */}
              {tcgAlso && (
                <>
                  <XpShow id="r1" arm="on">
                    <TcgAlso cents={tcgAlso.cents} href={tcgAlso.href} retailer={tcgAlso.retailer} market={r.market} />
                  </XpShow>
                  <XpSeen id="r1" />
                </>
              )}
            </>
          ) : (
            // Sold out everywhere: said plainly where the price would be (stock first), the stores that list it counted.
            <div id="best" className="card mt-4 p-5" data-stock-first="">
              <StockPill state="soldout">{stockHeadline({ inStockStores: 0, listedStores: stores.length, marketplaceOpen: false }, pre).text}</StockPill>
              <p className="mt-3 text-sm text-muted">
                {stores.length
                  ? `No ${r.adjective} store we track${r.market === "US" ? " and no TCGplayer seller" : ""} has it ${pre ? "open for pre-order" : "in stock"} right now. The stores that list it are below.`
                  : `None of the ${r.adjective} stores we track list it right now.`}
              </p>
              {/* Where to get it now, on the first screen (2026-12-19, a European visitor: "couldn't really give me EU prices"): most
                  sold-out pages are EU/UK ones, and the eBay box under the table was the only action. One labelled, tagged link to the
                  region's own eBay site (soldout-top-ebay), then a jump to every option; the in-stock alternative is the link below. */}
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" data-soldout-now="">
                <OutboundLink
                  href={ebaySearchUrl(ebayQ, r.region, "soldout-top-ebay")}
                  rel={REL_SPONSORED}
                  retailer={ebayRetailer(r.region)}
                  placement="soldout-top-ebay"
                  className="btn-ghost min-h-11 px-4 py-2"
                >
                  Find it on {ebayLabel(r.region)} <span aria-hidden="true">↗</span>
                </OutboundLink>
                <AdPill />
                <a href="#soldout" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
                  Every way to buy it <span aria-hidden="true">↓</span>
                </a>
              </p>
              {optionLink}
              {caseLink}
            </div>
          )}
          {bf && <BlackFridayStrip {...bf} />}
          {/* The price alert, under the best price where people look (2026-11-12: it was a text link under the whole table and the
              service held no alerts). RiftCompare's shared alert service emails when it drops (lib/alert-feed.ts, DECISIONS.md 2026-11-02).
              A button in the server HTML; the form opens in place on a tap, never by itself. */}
          {/* One tap for anyone signed in (2026-11-19); the ordinary form otherwise (components/premium/PriceAlert.tsx). */}
          <div id="price-alert" className="scroll-mt-28">
            <PriceAlert
              site={ALERT_SITE_KEY}
              productId={p.id}
              region={r.market}
              priceCents={here?.lowestPriceCents ?? null}
              className="mt-3"
              buttonClassName="btn-ghost min-h-10"
              prominent
              summary={here?.lowestPriceCents == null ? "Email me when a store has it at my price" : "Email me when the price drops"}
              a1
            />
          </div>
          {/* My collection (lib/vault.ts): valued in this region from /collection-prices.json, kept in the browser only. Under the price and the alert
              since 2026-12-22: on a phone it stood between the product's name and its price. */}
          <VaultAddButton id={p.id} name={heading} href={`/${r.region}/p/${p.slug}`} image={img?.small ?? null} market={r.market} currency={r.currency} addedCents={here?.lowestPriceCents ?? 0} className="mt-3" />
          {/* The a1 label test (lib/xp.ts, 8-22 Dec): the same ONE control, only its words and starting price differ by arm. */}
          {here?.lowestPriceCents != null && <XpSeen id="a1" />}
          {/* Back in stock (accounts, 2026-11-18, as DexCompare; one tap for any signed-in account since 2026-11-19), everyone else gives an email (free since 2026-11-18). */}
          {here?.lowestPriceCents == null && <RestockAlert site={ALERT_SITE_KEY} productId={p.id} region={r.market} />}
          {/* The test kit's p1 (15-29 Dec): "Open a virtual pack" (on) against today's page (off). Nothing but the button is in the HTML;
              the odds and prices load on a tap (/api/opener). */}
          {openKind && set && (
            <>
              <XpShow id="p1" arm="on">
                <PackOpener
                  setSlug={set.slug}
                  setName={set.name}
                  kind={openKind}
                  isBox={/Box/.test(p.productType)}
                  boxPrice={best ? `from ${money(best.priceCents, r.market)}` : null}
                  worthHref={boxValueHref(r.region, set.slug, openKind)}
                />
              </XpShow>
              <XpSeen id="p1" />
            </>
          )}
        </div>
      </div>

      {/* Jump links (P1 13: a long page needs anchors). Sticky under the header. */}
      <nav aria-label="On this page" className="sticky top-[var(--hdr)] z-20 -mx-4 mt-8 border-b border-line bg-bg/95 px-4 backdrop-blur sm:mx-0 sm:px-0">
        <ul className="scroller gap-1 py-1.5 text-sm font-semibold">
          {[
            ["#prices", "Prices"],
            ...(showHistory ? [["#history", "History"]] : []),
            ["#facts", "Facts"],
            ...(faq.length ? [["#faq-h", "FAQ"]] : []),
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="chip min-h-9 whitespace-nowrap">
                {label}
              </a>
            </li>
          ))}
          {/* q1's chip: the li stays in both arms (a <ul> holds only <li>), empty in the holdout, at the end of the row. */}
          <li>
            <XpShow id="q1" arm="on" inline>
              <QuietNavChip to={quietTcg("quiet-nav")} label="On TCGplayer" />
            </XpShow>
          </li>
        </ul>
      </nav>

      {/* Amazon card-care picks, moved up from under the table (2026-12-14, lib/amazon-accessories.ts): a compact strip between the
          buy box and the table from 16 Dec. US, UK and Canada only, only while a store has it in stock, never on a pre-order. */}
      {best && !pre && topPicks && <AmazonAccessories region={r.region} page={`/${r.region}/p/${p.slug}`} variant="strip" className="mt-6 max-w-3xl" />}

      <Section id="prices" title={tableTitle} className="mt-8 sm:mt-10">
        {newestCheck && (
          // One visible line for the whole table (growth report item 7, 2026-11-17): when the newest of these prices was read. Each row
          // still says its own age. Ago corrects the server's "3 hours ago" in the browser.
          <p className="mb-3 text-sm text-muted" data-prices-checked="">
            Prices checked <Ago iso={newestCheck} initial={timeAgo(newestCheck, now)} />
            {/* AEO (2026-12-08): the absolute day the newest listing was read, in the server HTML, so a crawler can quote it. */}
            {dayMonthYear(newestCheck) && <> · <span data-checked-date="">{dayMonthYear(newestCheck)}</span></>}
          </p>
        )}
        {p.offers.length ? (
          // eBay and TCGplayer are pinned at the top of the table, eBay first, TCGplayer second, then the stores cheapest first; each is an
          // ordinary row with its own button colour, and the cheapest row of the whole table is highlighted (owner, 2026-10-26).
          <OfferTable
            offers={p.offers}
            region={r.region}
            preorder={pre}
            packs={packs}
            ebay={{ slug: p.slug, query: ebayQ, floor: ebayFloor, packs: rowPacks(type?.key, packs) }}
            pinned={{ productName: p.name, tcgplayer, amazon: amazonLiveFor(p.slug, r.region), noAmazon: !amazonCarries(type?.key, !!amazonLiveFor(p.slug, r.region)) }}
            notes={notes}
            caseLine={caseLine}
          />
        ) : (
          <div className="card px-6 py-8 text-muted">
            None of the {r.adjective} stores we track list {p.name} right now.
          </div>
        )}
        {/* A store's paid spotlight (owner, 2026-12-09): under the table, never in it; only where that store has it in stock here. */}
        {p.offers.length > 0 && (
          <StoreSpotlight site="mtg" market={r.market} rows={p.offers.filter((o) => !o.marketplace).map((o) => ({ url: o.url, inStock: o.inStock }))} />
        )}
        {/* Fiverr usability review, 2026-11-25: "is this looking at all the pricing, or only the sites you get a commission from?" */}
        {p.offers.length > 0 && (
          <p className="mt-2 text-xs text-muted">
            Every store we track is listed, whether it pays us or not, in price order. <Link href="/methodology" className="underline decoration-line underline-offset-2 hover:text-ink">How we compare</Link>
          </p>
        )}
        {/* gw1 (lib/xp.ts, owner 2026-12-21): "Goes with this", this set's case, box or bundle on TCGplayer, for half of the visitors.
            Exposure only where the row has something to show (2+ picks), in both arms. */}
        {set && goesWith.length > 0 && (
          <>
            <XpShow id="gw1" arm="on">
              <GoesWith region={r.region} setName={set.name} picks={goesWith} linkable={goesWithLinkable} />
            </XpShow>
            <XpSeen id="gw1" />
          </>
        )}
        {/* Amazon card-care picks (owner, 2026-12-10: more Amazon clicks; lib/amazon-accessories.ts): US, UK and Canada only, only while a store has it in stock (never on a sold-out page), never on a pre-order. */}
        {best && !pre && !topPicks && <AmazonAccessories region={r.region} page={`/${r.region}/p/${p.slug}`} className="mt-5 max-w-3xl" />}
        {/* The test kit's t1 (lib/xp.ts, retention): the weekly price drops email under the table, for half of the visitors. */}
        {weeklyBoxLive() && (
          <>
            <XpShow id="t1" arm="on">
              <WeeklyDropsBox site={ALERT_SITE_KEY} region={r.market} siteName="MTG Compare" placement="product" className="mt-6 max-w-2xl" buttonClassName="btn-primary min-h-11" />
            </XpShow>
            <XpSeen id="t1" />
          </>
        )}
        {/* The test kit's x1 (17-31 Dec): "Split this with friends" (lib/box-split.ts) for a product with a fixed pack count of 6 or more,
            at the cheapest in-stock STORE price (never a marketplace). The control arm still shows a friend's plan when their link
            brought the visitor (#split=N). */}
        {splitStore && packs != null && packs >= 6 && (
          <>
            <XpShow id="x1" arm="on">
              <BoxSplit name={p.name} path={`/${r.region}/p/${p.slug}`} market={r.market} packs={packs} cheapest={{ cents: splitStore.priceCents, store: splitStore.storeName }} className="mt-6 max-w-xl" />
            </XpShow>
            <XpShow id="x1" arm="off">
              <BoxSplit arrivalOnly name={p.name} path={`/${r.region}/p/${p.slug}`} market={r.market} packs={packs} cheapest={{ cents: splitStore.priceCents, store: splitStore.storeName }} className="mt-6 max-w-xl" />
            </XpShow>
            <XpSeen id="x1" />
          </>
        )}
        <ReportPrice
          product={p.name}
          region={r.short}
          summary="Report a wrong price, stock or broken link"
          buttonClassName="btn-ghost min-h-10"
          stores={p.offers.filter((o) => !o.marketplace).map((o) => ({ name: o.storeName, price: money(o.priceCents, r.market) }))}
        />
        {/* Suggest a store (owner, 2026-12-04: "make sure suggest a store is visible"): beside the wrong-price report, where a buyer notices a missing shop. */}
        <p className="mt-2 text-sm text-muted" data-suggest-link>
          Know a store that sells this and is missing here?{" "}
          <Link href={`/contact?${new URLSearchParams({ product: p.name, region: r.short })}#suggest`} prefetch={false} rel="nofollow" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
            Suggest a store
          </Link>
        </p>
        {/* Collector pulse (2026-11-26, community plan): buying / holding / skipping, the split shown from 10 answers. */}
        <CollectorPulse productId={p.id} productName={p.name} className="mt-6" />
        {/* The giveaway (owner, 2026-11-26): inline under the table, never beside a buy button or above a price; nothing at all once it closes. */}
        <GiveawayStrip surface="product" className="mt-6" />
        {riftHref && (
          // The owner's other Pokémon site keeps what this one does not: TCGplayer's market price over time (lib/riftcompare.ts).
          <p className="mt-4 text-sm text-muted">
            <Icon name="clock" size={14} className="mr-1.5 inline align-[-2px]" />
            Price history: TCGplayer&rsquo;s market price for this product over time, with its TCGplayer and eBay prices, is on{" "}
            <a href={riftHref} rel={RIFT_REL} target="_blank" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              RiftCompare ↗
            </a>
          </p>
        )}
      </Section>
      {/* Price history moved under the price table (2026-12-06, owner: the rows first; the chart is secondary). */}
      {best && optionLink}
      {best && caseLink}
      {showHistory && (
        <section id="history" aria-labelledby="history-h" className="mt-12 sm:mt-14">
          <h2 id="history-h" className="font-display text-2xl font-bold tracking-tight">
            Price history <span className="font-normal text-muted">· cheapest in {r.inName} and TCGplayer&rsquo;s market price</span>
          </h2>
          <div className="mt-3">
            <PriceHistoryTwoLine values={chartDays.slice(-FREE_WINDOW)} market={r.market} tcg={tcgDays.slice(-FREE_WINDOW)} recorded={storeDaysRecorded(r.market, p.slug)} slug={p.slug} />
          </div>
        </section>
      )}
      {/* The page's one ad block, right after the prices and their chart, where a shopper decides (owner, 2026-12-27: "smarter ad
          placements"): this set's own products first. It sat at the very end of the page until then. Below the chart, not above it, so it
          never touches the "Goes with this" row of the gw1 test (to 4 Jan). Never above the prices. */}
      <InlineAds region={r.region} tiles={tcgTiles} className="mt-10" about={set} />
      {/* What it actually sold for (owner, 2026-12-07): the question a price history raises for a collector or a reseller, answered by
          eBay's own sold listings. One tagged text link with its Ad tag, under the chart and below the price table, never a price of ours. */}
      <XpShow id="s1" arm="on">
        <EbaySoldLink region={r.region} query={ebayQ} placement="product-sold" className="mt-4" />
      </XpShow>
      <XpSeen id="s1" />
      <XpSeen id="q1" />

      {/* The set's chase cards (owner, 2026-12-19: singles back; components/ChaseCards.tsx): five dearest, paid links, graded for US$20+. */}
      {set && chaseCards.length > 0 && (
        <ChaseCards setName={set.name} region={r.region} cards={chaseCards} setHref={`${CARDS_HUB}/${chaseCards[0].set}`} />
      )}

      {/* eBay and TCGplayer are rows of the table now (pinned at its top), so an in-stock page has no separate marketplaces panel. Sold out
          everywhere, the callout still says so plainly and leads to the marketplaces and to what is in stock instead. */}
      {!best && (
        <div id="soldout" className="mt-10">
          <SoldOutCallout
            region={r.region}
            productName={p.name}
            storesListing={stores.length}
            notChecked={stores.filter((o) => offerStock(o, now) === "unknown").length}
            tcgplayer={tcgplayer}
            ebayQuery={ebayQ}
            pick={ebayPick}
            instead={typeLink}
          />
        </div>
      )}

      {/* The small eBay + TCGplayer pair under the best price is gone (owner, 2026-12-03: remove the ads that get no clicks): 7
          clicking visitors in 14 days. DECISIONS.md, 2026-12-03. */}

      {/* The Discord hub, under the price table (owner, 2026-11-20): this site's own invite, with the reason to join. */}
      {/* TCGplayer's Cyber Weekend banner (lib/tcgplayer-cyber.ts): under the price table, 22 Nov to 1 Dec, labelled Ad. */}
      <TcgplayerCyberBanner href={tcgplayerSearchUrl(p.name, r.region, "tcgplayer-cyber-banner")} at={now} className="mt-6" />

      <DiscordCta href={DISCORD_INVITE} className="mt-6" />

      {!best && alternatives.length > 0 && (
        <Section id="instead" title="In stock instead" href={typeLink.href} linkLabel="See all">
          <ProductRail products={alternatives} region={r.region} label="In stock instead" />
        </Section>
      )}

      {best ? (
        <>
          {factsCard}
          {stripAt === "table" && strip}
        </>
      ) : (
        <>
          {stripAt === "table" && strip}
          {factsCard}
        </>
      )}


      {/* The next set on pre-order, when there is one (components/PreorderBanner: gone on its release day). */}
      <div className="mt-12">
        <PreorderBanner region={r.region} />
      </div>

      <section aria-labelledby="about-h" className="mt-14 max-w-3xl">
        <h2 id="about-h" className="font-display text-2xl font-bold tracking-tight">
          About {heading}
        </h2>
        <div className="mt-4 space-y-3 leading-7 text-muted">
          {intro.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <XpShow id="q1" arm="on">
            <QuietAbout name={heading} tcg={quietTcg("quiet-about")} ebay={quietEbay("quiet-about")} />
          </XpShow>
        </div>
        <nav aria-label="Keep exploring" className="mt-6">
          <h3 className="eyebrow">Keep exploring</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {explore.map((l) => (
              <li key={l.href}>
                <Link href={l.href} prefetch={false} className="chip min-h-10">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      {faq.length > 0 && (
        <section aria-labelledby="faq-h" className="mt-14 max-w-3xl">
          <h2 id="faq-h" className="font-display text-2xl font-bold tracking-tight">
            Questions about {heading}
          </h2>
          <dl className="mt-4 space-y-5">
            {faq.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-1 leading-7 text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {grid.length > 0 && set && (
        <Section title={`More from ${set.name}`} href={`/${r.region}/sets/${set.slug}`} linkLabel="Whole set">
          <ProductGrid products={grid} region={r.region} />
        </Section>
      )}


      {best && !p.setCode && alternatives.length > 0 && (
        <Section title={`More ${type ? type.plural : "sealed products"} in ${r.inName}`} href={typeLink.href} linkLabel="See all">
          <ProductRail products={alternatives} region={r.region} label={`More ${type ? type.plural : "sealed products"}`} />
        </Section>
      )}

      {stripAt === "bottom" && (
        <>
          <NoPreFooter />
          {strip}
        </>
      )}

      {best && bestLink ? (
        <StickyBuyBar
          region={r.region}
          anchor="best"
          preorder={pre}
          store={{ cents: best.priceCents, storeName: best.storeName, href: bestLink.href, rel: bestLink.rel, retailer: offerRetailer(best.store, best.storeName, r.market), marketplace: best.marketplace }}
          pick={ebayPick}
          tcg={barTcg}
        />
      ) : (
        <StickyBuyBar region={r.region} anchor="soldout" pick={ebayPick} search={{ href: ebaySearchUrl(ebayQ, r.region, "product-sticky"), line: `Sold out at ${r.adjective} stores` }} />
      )}

      {/* Remembered in this browser only, for the region home's "Recently viewed" (components/Recent.tsx). */}
      <RecentTracker region={r.region} slug={p.slug} id={p.id} name={heading} img={thumb(p.imageUrl, 200)} cents={here?.lowestPriceCents ?? null} />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
      {/* GEO (Bill, 18 Dec 2026): the questions the page answers in its visible FAQ, as FAQPage, so answer engines can quote them. */}
      {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(faq)) }} />}
    </div>
  );
}


/** The best-price button's words. A/B g1 (lib/xp.ts) tried "View deal at <store>"; it lost by 55% and was stopped 11 Dec 2026. */
function g1Label(now: string, store: string) {
  return <>{`${now} ${store}`}</>;
}
