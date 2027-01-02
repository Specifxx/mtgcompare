import { AppStoreBadge } from "@/components/AppStoreBadge";
import { SinceHome } from "@/components/account/SinceHome";
import { DayBar } from "@/components/plans/DayBar";
import { WeeklyDropsBox } from "@/components/WeeklyDropsBox";
import { CompareTag } from "@/components/home/CompareTag";
import { NewCardsStrip } from "@/components/NewCardsStrip";
import { weeklyBoxLive } from "@/lib/weekly-box";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import Link from "@/components/Link";
import { cache } from "react";
import type { Metadata } from "next";
import { GiveawaySign } from "@/components/giveaway/GiveawaySign";
import { BrowseAds, HeroAd } from "@/components/HomeAds";
import { BROWSE_MAX } from "@/lib/home-ads";
import { Ago } from "@/components/Ago";
import { AnswerParts } from "@/components/AnswerLine";
import { RecentlyViewed } from "@/components/Recent";
import { NoPreFooter } from "@/components/Ebay";
import { ProductGrid } from "@/components/ProductGrid";
import { SearchBox } from "@/components/SearchBox";
import { Hero, HeroPill, riseAt, WaysIn, type Way } from "@/components/home/Hero";
import { HeroHand } from "@/components/home/HeroHand";
import { FlagshipSisters } from "@/components/FlagshipSisters";
import { RegionChips } from "@/components/RegionChips";
import { Empty, Section, type EmptyAction } from "@/components/Section";
import { Tabs, type Tab } from "@/components/Tabs";
import { Folds } from "@/components/Fold";
import { homeRails, regionOverview, homeAdTiles, tcgplayerTiles, type ProductCardData } from "@/lib/data";
import { InlineAds } from "@/components/InlineAds";
import { heroTries, homePics, HomeStory, homeStories } from "@/components/home/HomeStory";
import { SearchTries } from "@/components/home/SearchTries";
import { LaunchAlertRow } from "@/components/LaunchAlertRow";
import { HomeMoving } from "@/components/home/HomeMoving";
import { homeCases } from "@/lib/home-cases";
import { HomeGuides } from "@/components/home/HomeGuides";
import { backInStockData, priceMovesData } from "@/lib/stock-data";
import { homeGuides } from "@/content/guides/home";
import { homeLine } from "@/lib/home-line";
import { heroArt } from "@/lib/landing-ads";
import { SITE_NAME } from "@/lib/site";
import { dealsCopy, dealsInMarket, nearestRegion } from "@/lib/deals";
import { BoxingDayDeals } from "@/components/BoxingDayDeals";
import { boxingPush } from "@/lib/boxing-push";
import { cardOpen } from "@/lib/compact";
import { dayMonthYear, money, plural, timeAgo } from "@/lib/format";
import { thumb } from "@/lib/images";
import { FEATURE_MIN_USD_CENTS, featured as featuredByPrice, featureWorthy, priciestFirst } from "@/lib/feature-floor";
import { openPreorderGuides } from "@/lib/preorder-guides";
import { featureOrder, isPreorderSet, formatRelease } from "@/lib/release";
import { REGIONS, regionOrNotFound, type Market, type RegionInfo } from "@/lib/regions";
import { ogCardImage, pageMeta, regionAlternates } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { SET_BY_CODE, SETS, type MtgSet } from "@/lib/sets";
import { storesInMarket } from "@/lib/stores";
import { emptyHomeReport, loadHomeReport } from "@/lib/home-report";
import { MarketReport } from "@/components/home/MarketReport";
import { SetIndex } from "@/components/SetIndex";
import { setCountsGrouped, typeLabelsInMarket } from "@/lib/hub-data";
import { rankCards } from "@/lib/home-demand";

// Rendered per request and kept by Vercel's CDN for a day (next.config.js, CDN_PAGES), never ISR: an ISR write
// costs about twenty renders, and the data only changes with a release, which empties the CDN anyway.
export const dynamic = "force-dynamic";

// The overview's counts go into the description ("1,591 in stock today") and the hero's trust line: one read, shared.
const getOverview = cache((market: Market) => regionOverview(market));

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const n = storesInMarket(r.market).length;
  const overview = await getOverview(r.market);
  const title = seoCopy.homeTitle(r, n);
  const meta = pageMeta({
    title: seoTitleText(title),
    description: seoCopy.homeDescription(r, n, overview.inStock),
    path: `/${r.region}`,
    alternates: regionAlternates(r.region, ""),
  });
  return {
    ...meta,
    title,
    // The region's own share card (app/og/[region]): what a link to /au or /us shows on Reddit, Discord or X.
    openGraph: { ...meta.openGraph, images: [ogCardImage(`/og/${r.region}`, `MTG Compare: Magic sealed prices across ${n} ${r.adjective} stores`)] },
  };
}

/**
 * A region's home, the minimal look (owner, 2026-11-13: "we're making things too complicated … get rid of the products on the hero
 * … cull the features that we show"; DECISIONS.md, ported from DexCompare). Six blocks and no more: the hero (words, the search,
 * the regions, six ways in, never a product), ONE shelf of what is in stock with its lists behind tabs, the latest sets, the weekly
 * email, the page's one ad block, then the reading matter folded to a line each. What left the page is one click away in the
 * header's menus and the footer: the type chips, the "Coming soon" and sale cards (the next set's pre-order hub is the hero's one
 * pill and a tab of the shelf; the sale has the strip under the header), both eBay strips, the older-sets rows, the guides list,
 * "How MTG Compare works" (it is on /about) and the reviews.
 */
export default async function RegionHome({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const adTiles = await homeAdTiles().catch(() => []);
  const [{ boxes, etbs, boxesAndCases, packs, decks, secretLairs, preorders, latestSets: bySet }, overview, allDeals, report, setCounts, listedTypes, tcgTiles, moves, back, cases] = await Promise.all([
    homeRails(r.market),
    getOverview(r.market),
    dealsInMarket(r.market, { take: 24 }),
    // The written market report, moved here from the landing page (2026-10-25): this region's figures, folded under the products.
    loadHomeReport(r.region).catch(() => emptyHomeReport(r.region)),
    setCountsGrouped(r.market),
    typeLabelsInMarket(r.market),
    tcgplayerTiles({ take: 12, minCents: FEATURE_MIN_USD_CENTS }).catch(() => []),
    // The price drops and restocks of "See what's moving" (components/home/HomeMoving.tsx): the same reads as /price-moves and /back-in-stock.
    priceMovesData(r.market).catch(() => null),
    backInStockData(r.market, 12).catch(() => null),
    homeCases(r.market).catch(() => []),
  ]);
  // The hero's line: the most wanted Play Booster Box here at its cheapest store, from the shelf's own ranking.
  const line = await homeLine(r, boxes).catch(() => []);
  const [tries, stories, pics] = await Promise.all([heroTries(r.region), homeStories([r.region]), homePics(r.region)]);
  // The soonest upcoming set with a pre-order page: the hero's pill and the pre-order tab's "see all" go there.
  const preorderGuide = openPreorderGuides(undefined, r.region)[0] ?? null;
  const storeCount = storesInMarket(r.market).length;
  // The newest released set leads, the set on pre-order second (release.ts featureOrder): a pre-order is never the first tile.
  const latestSets = featureOrder(SETS.filter((s) => bySet.has(s.code)).slice(0, 4).map((s) => s.code)).map((c) => SET_BY_CODE.get(c)!);
  // The deals and the pre-orders feature the dearer products (lib/feature-floor.ts, owner 2026-11-12): deals by the biggest saving
  // in money, so a $40 off a Collector box leads a $3 off a pack; the pre-orders keep every one only when none clears the floor.
  // Then each list most likely to earn first (owner, 2026-11-18; lib/home-rank.ts): the saving and the price stay the tie-breaks.
  const push = boxingPush();
  const deals = rankCards(priciestFirst(allDeals.filter((p) => featureWorthy(p.lowestPriceCents, r.market)), r.market, (p) => (p.medianOpenCents ?? 0) - (p.lowestPriceCents ?? 0))).slice(0, 8);
  // MOST POPULAR FIRST (owner, 2026-11-20: "just have the most popular as the first … what shows on the homepage, and this should be
  // across all sites"): the shelf's first tab is every in-stock box, ETB/collector box and pack, ordered by what visitors here
  // viewed and clicked (lib/home-rank.ts, data/demand.json), eight of them. The type tabs stay behind it. In-stock Commander decks
  // and Secret Lair drops join the pool (merch, 2026-11-23: 8 of the top 20 US product pages in 7 days were decks or drops, and none
  // could reach this tab); they only enter on demand, after boxes, ETBs and packs among equals, and take at most three of the eight
  // so the boxes that earn most keep the rest.
  const extras = new Set([...decks, ...secretLairs].map((p) => p.slug));
  let extraSlots = 3;
  const popular = rankCards([...boxes, ...etbs, ...packs, ...decks, ...secretLairs].filter((p, i, all) => all.findIndex((q) => q.slug === p.slug) === i))
    .filter((p) => !extras.has(p.slug) || extraSlots-- > 0)
    .slice(0, 8);
  const preorderShelf = (() => {
    const top = featuredByPrice(preorders, r.market, (p) => p.lowestPriceCents, 8);
    return rankCards(top.length ? top : preorders, { preorder: true });
  })();
  const other = REGIONS[nearestRegion(r.region)];
  const preorderLink = { href: `/${r.region}/releases`, label: "Pre-orders" };
  // The hero's ways in: the six pages most visitors want next. Never products.
  const ways: Way[] = [
    { href: `/${r.region}/type/play-booster-boxes`, label: "Play booster boxes", icon: "box" },
    ...(listedTypes.has("Play Booster Box Case") ? [{ href: `/${r.region}/type/play-booster-box-cases`, label: "Cases", icon: "bundle" } as Way] : [{ href: `/${r.region}/sets`, label: "All sets", icon: "sets" } as Way]),
    { href: `/${r.region}/type/collector-booster-boxes`, label: "Collector boxes", icon: "collector" },
    { href: `/${r.region}/type/commander-decks`, label: "Commander decks", icon: "deck" },
    { href: `/${r.region}/type/play-booster-packs`, label: "Booster packs", icon: "bundle" },
    { href: `/${r.region}/deals`, label: "Deals", icon: "tag" },
  ];
  // The one shelf (components/Tabs.tsx): every list is server-rendered and stays in the HTML; a tab only chooses which is shown.
  const shelf: Tab[] = [
    // Boxes and cases first, for every visitor (owner, 2026-12-18: "Lets just change it to boxes for now and see how it performs in
    // 7 days"; "cases are important"; lib/data.ts boxesAndCases). Most popular is the next tab.
    ...(boxesAndCases.length
      ? [
          {
            label: "Boxes and cases",
            panel: (
              <Shelf
                r={r}
                heading={`Booster boxes and cases in stock in ${r.inName}, newest sets first`}
                note="Each set's case and box side by side, at its lowest in-stock price."
                products={boxesAndCases}
                // A region that lists no Play Booster Box Case (NZ and SG today) has no cases page: a 404, so "see all" goes to the boxes.
                href={listedTypes.has("Play Booster Box Case") ? `/${r.region}/type/play-booster-box-cases` : `/${r.region}/type/play-booster-boxes`}
                all={listedTypes.has("Play Booster Box Case") ? "All booster box cases" : "All play booster boxes"}
              />
            ),
          },
        ]
      : []),
    ...(popular.length
      ? [
          {
            label: "Most popular",
            panel: (
              <Shelf
                r={r}
                heading={`Most popular in ${r.inName} right now`}
                note="What shoppers here open and buy most, each at its lowest in-stock price."
                products={popular}
                href={`/${r.region}/sealed`}
                all="All sealed products"
                // The weekly Hot 100 as words at the shelf's foot (merch, 2026-11-27: /us/hot-100 took 5,226 views in 7 days against
                // the home's 387, and no home link reached it). After the products, so the phone tidy's products-first order holds.
                more={{ href: `/${r.region}/hot-100`, label: "This week's Hot 100" }}
              />
            ),
          },
        ]
      : []),
    {
      label: "Play booster boxes",
      panel: (
        <Shelf
          r={r}
          heading={`Play Booster Boxes in stock in ${r.inName}, newest sets first`}
          products={boxes}
          href={`/${r.region}/type/play-booster-boxes`}
          all="All Play Booster Boxes"
          empty="No booster boxes in stock right now."
          emptyActions={[preorderLink, { href: `/${other.region}/type/play-booster-boxes`, label: `Booster boxes in ${other.inName}` }]}
        />
      ),
    },
    {
      label: "Collector boxes",
      panel: (
        <Shelf
          r={r}
          heading={`Collector Booster Boxes in stock in ${r.inName}, newest sets first`}
          products={etbs}
          href={`/${r.region}/type/collector-booster-boxes`}
          all="All Collector Booster Boxes"
          empty="No Collector Booster Boxes in stock right now."
          emptyActions={[preorderLink, { href: `/${other.region}/type/collector-booster-boxes`, label: `Collector boxes in ${other.inName}` }]}
        />
      ),
    },
    // Single booster packs (owner, 2026-11-17: the front page sold only boxes): Play, Collector, Set and Draft packs taking turns, each at its own price.
    ...(packs.length
      ? [
          {
            label: "Booster packs",
            panel: (
              <Shelf
                r={r}
                heading={`Booster packs in stock in ${r.inName}, newest sets first`}
                note="Single booster packs, priced per pack."
                products={packs}
                href={`/${r.region}/type/play-booster-packs`}
                all="All Play Booster Packs"
              />
            ),
          },
        ]
      : []),
    ...(deals.length
      ? [
          {
            label: "Deals",
            panel: <Shelf r={r} heading={dealsCopy.rail} note={`${dealsCopy.railKicker} of the stores that have it in stock.`} products={deals} href={`/${r.region}/deals`} all="All deals" />,
          },
        ]
      : []),
    ...(preorderShelf.length
      ? [
          {
            label: "Pre-orders",
            panel: (
              <Shelf
                r={r}
                heading={`Open for pre-order in ${r.inName}`}
                products={preorderShelf}
                href={preorderGuide ? `/${r.region}/preorders/${preorderGuide.set.slug}` : `/${r.region}/releases`}
                all={preorderGuide ? `Compare ${preorderGuide.set.name} pre-orders` : "Release calendar"}
              />
            ),
          },
        ]
      : []),
  ];

  // The banners lower down start where the row under the hero stopped, so a visitor sees other products there.
  const lowerTiles = [...tcgTiles.slice(BROWSE_MAX), ...tcgTiles.slice(0, BROWSE_MAX)];
  return (
    <div>
      {/* Boxing Day at the very top (owner, 2026-12-25: "the Boxing Day stuff, it should go at the top"); its deals and ad tiles stay lower. */}
      {push && <BoxingDayDeals part="band" r={r} push={push} deals={deals.length ? deals : allDeals.slice(0, 8)} total={allDeals.length} capped={allDeals.length >= 24} tiles={tcgTiles} href={`/${r.region}/boxing-day`} className="page mt-3" />}
      <Hero
        art={heroArt()}
        sign={<GiveawaySign />}
        ad={<HeroAd region={r.region} tiles={adTiles} />}
        hand={<HeroHand region={r.region} items={popular.map((p) => ({ slug: p.slug, name: p.name, img: p.imageUrl, cents: p.lowestPriceCents, stores: p.inStockStores }))} />}
        ways={<WaysIn links={ways} label={`Popular pages in ${r.inName}`} />}
      >
        {/* Where the page sits (and its BreadcrumbList), out of the centred column's way: the hero's top left corner. */}
        <div className="hero-crumbs">
          <Breadcrumbs items={[{ href: "/", label: "MTG Compare" }, { label: r.name }]} />
        </div>
        {/* The one small line above the headline: the next set's pre-order hub while one is open (it was a card under the hero).
            The date is left out on a phone, where a long set name would wrap the pill. */}
        {preorderGuide && (
          <HeroPill href={`/${r.region}/preorders/${preorderGuide.set.slug}`}>
            <span className="min-w-0 truncate">
              <b>{preorderGuide.set.name}</b> pre-orders<span className="hidden sm:inline"> · out {formatRelease(preorderGuide.set.releaseDate)}</span>
            </span>
          </HeroPill>
        )}
        <CompareTag>Price comparison site · {plural(storeCount, `${r.adjective} store`)}</CompareTag>
        <h1 className="hero-h1 hero-h1-long rise-solid">
          Compare MTG booster box, bundle &amp; Commander deck prices in <span className="text-brand">{r.inName}</span>
        </h1>
        {/* Today's price straight after the slogan (lib/home-line.ts, 2026-12-22). With no box in stock at a store: how many we check. */}
        <p className="hero-sub rise sm:max-w-3xl" style={riseAt(1)} data-answer="">
          Every price. One look.{" "}
          {line.length > 0 ? (
            <>
              <AnswerParts parts={line} /> {SITE_NAME} checks {plural(storeCount, `${r.adjective} store`)}
              {r.market === "US" && " and TCGplayer"}.
            </>
          ) : (
            <>
              Today&rsquo;s prices and stock from {plural(storeCount, `${r.adjective} store`)}, cheapest first.
            </>
          )}
        </p>
        <div className="hero-search rise" style={riseAt(2)}>
          <SearchBox region={r.region} size="lg" />
          <SearchTries words={tries} />
        </div>
        {/* Phones get the title, the search and the ways in only (owner, 2026-12-21: "a search bar and 21 things I could click" before
            any product): the gift line and Penny stay md and up. The region row is
            back on phones as one line (owner, 2027-01-01), globals.css `region-strip`. */}
        <div className="region-strip">
          <RegionChips region={r.region} className="hero-markets rise mt-6 justify-center" style={riseAt(3)} />
        </div>
        {/* One quiet line of facts (it was three chips). A live <time>: the page is cached for a day, so a fixed "3 hours ago" would freeze. */}
        <p className="hero-meta rise" style={riseAt(5)}>
          <span>
            <span className="live" aria-hidden="true" /> <b>{storeCount.toLocaleString("en")}</b> stores
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <b>{overview.inStock.toLocaleString("en")}</b> in stock
          </span>
          {/* On a phone the line breaks here: the dot would hang at the end of the first line, so it is only drawn where all three fit. */}
          <span aria-hidden="true" className="max-[479px]:hidden">
            ·
          </span>
          <span className="max-[479px]:basis-full">checked {overview.lastChecked ? <><Ago iso={overview.lastChecked.toISOString()} initial={timeAgo(overview.lastChecked)} /> (<span data-checked-date="">{dayMonthYear(overview.lastChecked)}</span>)</> : "every six hours"}</span>
        </p>
        <AppStoreBadge place="hero" className="mt-4 text-center" />
      </Hero>
      {/* The ads right under the hero, the page's full width (owner, 2026-12-28: "the very, very top … right under the hero"). */}
      <BrowseAds region={r.region} tiles={adTiles} />
      {/* Our other flagship card sites, one thin row (owner, 2026-12-17; components/FlagshipSisters.tsx). */}
      <FlagshipSisters className="mt-3 max-md:hidden" />
      {/* Boxing Day (24-26 Dec; owner, 2026-12-25): the bold deals block with its TCGplayer and eBay tiles, under the hero. */}
      {push && (
        <div className="page">
          <BoxingDayDeals part="rest" r={r} push={push} deals={deals.length ? deals : allDeals.slice(0, 8)} total={allDeals.length} capped={allDeals.length >= 24} tiles={tcgTiles} href={`/${r.region}/boxing-day`} className="mt-8" />
        </div>
      )}
      {/* The page places its own ad block (below): none above the footer. */}
      <NoPreFooter />
      <div className="home-flow page">
        {/* A free day of Premium for coming back (owner, 2026-12-30; components/plans/DayBar.tsx): one slim row, as tall in every state. */}
        <DayBar place="home" className="pl-daily-home pl-daily-gap" />
        {/* What got cheaper or came back since a member's last visit (owner, 2027-01-01; components/account/SinceHome.tsx): browser only. */}
        <SinceHome className="mb-7" />
        {/* The one section of moving prices (owner, 2026-12-28: "have all of that inside the see what's moving before you buy"), in the place
            of the boxes shelf, the Premium block and "What changed this week". */}
        <HomeMoving region={r.region} data={{ [r.region]: { cases, deals: deals.length >= 2 ? deals : allDeals, drops: moves?.enough ? moves.down : [], backs: back?.enough ? back.items : [] } }} className="mt-8 sm:mt-10" />
        {/* The next set out: one email when it is in stock (components/LaunchAlertRow.tsx, 2027-01-01). Under the prices, never above them. */}
        <LaunchAlertRow setCode={preorderGuide?.set.code} r={r} place="home" className="mt-8" />
        <NewCardsStrip className="home-new mt-6" />

        {/* The second pair of banners, under the section above. */}
        <InlineAds region={r.region} tiles={lowerTiles} className="mt-10" home={!push} />

        {/* Guides and price analysis, the second block (owner, 2026-12-20: guides "very easily accessible" on the home page). */}
        <HomeGuides r={r} guides={homeGuides(r.region)} />

        {/* What is in stock, by kind: below the moving prices since 2026-12-28 (owner: boxes first "doesn't draw people in"). Every product
            link it always had stays in the HTML. */}
        {overview.products === 0 ? (
          <div className="home-shelf mt-10">
            <Empty actions={[{ href: `/${other.region}`, label: `MTG Compare ${other.name}` }]}>We&rsquo;re still reading {r.adjective} stores for the first time. Check back shortly.</Empty>
          </div>
        ) : (
          <Section title="In stock today" className="home-shelf reveal mt-16 sm:mt-24">
            <Tabs tabs={shelf} label={`In stock in ${r.inName} today`} />
          </Section>
        )}

        {latestSets.length > 0 && (
          <Section title="Latest sets" href={`/${r.region}/sets`} linkLabel="All sets" className="reveal mt-16 sm:mt-24">
            {/* Two columns, not four: a Magic set's name and its "Play Booster Box from $179.99" line need the width. */}
            <ul className="grid gap-3 md:grid-cols-2">
              {latestSets.map((s) => (
                <li key={s.code} className="flex min-w-0">
                  <SetTile r={r} s={s} items={bySet.get(s.code) ?? []} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* The weekly price-drops email, one field (components/WeeklyDropsBox.tsx, 2026-11-12). */}
        {weeklyBoxLive() && <WeeklyDropsBox site={ALERT_SITE_KEY} region={r.market} siteName="MTG Compare" placement="home" className="reveal mx-auto mt-16 max-w-2xl sm:mt-24" buttonClassName="btn-primary min-h-11" />}


        {/* What the site does, shown while the page scrolls: after the ads, the prices and the guides, which stay the page's
            main focus (owner, 2026-12-29). */}
        <HomeStory stories={stories} pics={pics} only={r.region} className="mt-16 sm:mt-24" />

        {/* The reading matter: in the HTML for a crawler and for find-in-page, one line each until opened (components/Fold.tsx). */}
        <Folds label={`More about Magic sealed prices in ${r.inName}`}>
          <MarketReport report={report} />
          {/* Every set listed here, so every set page is two clicks from the landing page and its products three (2026-10-25). */}
          <SetIndex r={r} counts={setCounts} types={listedTypes} />
        </Folds>
        {/* The visitor's own recently viewed products, from this browser's storage: rendered at the end, so nothing above moves. */}
        <RecentlyViewed region={r.region} />
      </div>
    </div>
  );
}

/** One list of the shelf: its products, then the way to all of them. The heading is for a screen reader's outline (the tab says it). */
function Shelf({
  r,
  heading,
  note,
  products,
  href,
  all,
  empty,
  emptyActions,
  more,
}: {
  r: RegionInfo;
  heading: string;
  note?: string;
  products: ProductCardData[];
  href: string;
  all: string;
  empty?: string;
  emptyActions?: EmptyAction[];
  more?: { href: string; label: string };
}) {
  return (
    <>
      <h3 className="sr-only">{heading}</h3>
      {note && <p className="-mt-1 mb-5 text-sm text-muted">{note}</p>}
      {products.length ? <ProductGrid products={products} region={r.region} /> : <Empty actions={emptyActions}>{empty}</Empty>}
      <p className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:mt-10">
        <Link href={href} prefetch={false} className="btn-ghost min-h-11 px-5">
          {all} <span aria-hidden="true">→</span>
        </Link>
        {more && (
          <Link href={more.href} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
            {more.label} <span aria-hidden="true">&nbsp;→</span>
          </Link>
        )}
      </p>
    </>
  );
}

/**
 * A latest set, as one tile: its logo (or, for a set with none yet, its booster box on a plate), its name and release date, and
 * what its headline product costs today. The whole tile is the link to the set's page, which lists every product.
 */
function SetTile({ r, s, items }: { r: RegionInfo; s: MtgSet; items: ProductCardData[] }) {
  const order = ["Play Booster Box", "Collector Booster Box", "Bundle"];
  const lead = items
    .filter((p) => cardOpen(p) && order.includes(p.productType))
    .sort((a, b) => order.indexOf(a.productType) - order.indexOf(b.productType))[0];
  const pre = isPreorderSet(s.code);
  const art = s.logo ? null : thumb(items.find((p) => p.imageUrl && (p.productType === "Play Booster Box" || p.productType === "Collector Booster Box"))?.imageUrl, 200);
  return (
    <Link href={`/${r.region}/sets/${s.slug}`} prefetch={false} className="set-tile group">
      {s.logo ? (
        <span className="set-tile-art">
          <img src={s.logo} alt={`${s.name} logo`} width={96} height={40} className="h-full w-full object-contain" loading="lazy" decoding="async" />
        </span>
      ) : art ? (
        <span className="set-tile-art plate">
          <img src={art} alt={s.name} width={56} height={56} className="h-full w-full object-contain p-1 mix-blend-multiply" loading="lazy" decoding="async" />
        </span>
      ) : (
        <span className="set-tile-art bg-brand-soft font-display text-lg font-bold text-brand-strong">{s.name.slice(0, 1)}</span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-display text-base font-bold leading-tight transition-colors group-hover:text-brand">{s.name}</span>
        <span className="mt-0.5 block text-xs text-faint">
          {pre ? "Releases" : "Released"} {formatRelease(s.releaseDate)}
        </span>
        {lead && (
          // The type may be cut short on a narrow phone; the price never is. The space is for a reader of the text: a flex row draws none.
          <span className="mt-1 flex min-w-0 items-baseline gap-1 text-sm text-muted">
            <span className="truncate">{lead.productType} from</span>{" "}
            <b className="tabular shrink-0 font-semibold text-ink">{money(lead.lowestPriceCents, r.market)}</b>
          </span>
        )}
      </span>
    </Link>
  );
}
