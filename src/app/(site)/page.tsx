import { AppStoreBadge } from "@/components/AppStoreBadge";
import { SinceHome } from "@/components/account/SinceHome";
import { DayBar } from "@/components/plans/DayBar";
import type { Metadata } from "next";
import { CompareTag } from "@/components/home/CompareTag";
import { RailTilesProvider } from "@/components/RailTiles";
import { TakeoverTcgFeed } from "@/components/TakeoverTcgFeed";
import { GiveawaySign } from "@/components/giveaway/GiveawaySign";
import { SoftBrowseAds, SoftHeroAd } from "@/components/HomeAds";
import { SoftSideAds } from "@/components/SideAds";
import { SoftGutterAds } from "@/components/GutterAds";
import { HomeRegionGrid } from "@/components/HomeRegionGrid";
import { RegionChips } from "@/components/RegionChips";
import { homeLine } from "@/lib/home-line";
import { regionPicks } from "@/lib/picks";
import { REGION_LIST, REGIONS, X_DEFAULT_REGION } from "@/lib/regions";
import { heroTries, homePics, HomeStory, homeStories } from "@/components/home/HomeStory";
import { SearchTries } from "@/components/home/SearchTries";
import { HomeMoving } from "@/components/home/HomeMoving";
import { homeCases } from "@/lib/home-cases";
import { HomeGuides } from "@/components/home/HomeGuides";
import { homeGuides } from "@/content/guides/home";
import { DEFAULT_OG_IMAGE, breadcrumbJsonLd, jsonLd } from "@/lib/seo";
import { SITE_NAME, SITE_URL, sectionHref } from "@/lib/site";
import { STORES } from "@/lib/stores";
import { ChristmasGifts } from "@/components/home/ChristmasGifts";
import { Hero, riseAt, type Way } from "@/components/home/Hero";
import { HAND } from "@/components/home/HeroHand";
import { SoftHeroHand } from "@/components/home/SoftHeroHand";
import { HomeLine } from "@/components/home/HomeLine";
import { FlagshipSisters } from "@/components/FlagshipSisters";
import { SoftWaysIn } from "@/components/home/SoftWaysIn";
import { SoftHeroSearchBox } from "@/components/HeaderNav";
import { LandingAds } from "@/components/home/LandingAds";
import { NewCardsStrip } from "@/components/NewCardsStrip";
import { heroArt, landingAdTiles, landingGutterTiles, landingRailTiles, landingTcgTiles } from "@/lib/landing-ads";
import { remix, uniqueTiles } from "@/lib/ad-singles";
import { dealsInMarket } from "@/lib/deals";
import { featureWorthy, priciestFirst } from "@/lib/feature-floor";
import { rankCards } from "@/lib/home-demand";
import { boxingPush } from "@/lib/boxing-push";
import { BoxingDayDeals } from "@/components/BoxingDayDeals";
import { SoftRegionSlot } from "@/components/SoftRegionSlot";

// Rendered per request and kept by Vercel's CDN for a day (next.config.js CDN_PAGES, "/"), like the region pages, never ISR and never
// prerendered at build (a build reads no data: tests/vercel-ignore-build.test.ts). The region block's default (US) picks come from the
// public data files; the counts from the store registry. It reads no cookie or header: one copy for everyone.
export const dynamic = "force-dynamic";

// Retargeted 2026-10-23 at the sealed queries people search (DECISIONS.md, "Retarget the landing page at sealed queries"): the
// product kinds first, the brand last. Under 60 and 155 characters (tests/seo-titles.test.ts).
const TITLE = `MTG Booster Box & Commander Deck Prices | ${SITE_NAME}`;
const DESCRIPTION = `Compare MTG booster box, Collector Booster box, Bundle and Commander deck prices across ${STORES.length} stores in the US, UK, Australia, Canada and more.`;

/**
 * The landing page's metadata. hreflang: the seven region homes, and x-default this page, the region chooser that every region
 * home names as its own x-default (seo.ts regionAlternates): the return links. `absolute`: the layout's "%s | MTG Compare" template
 * would brand it twice. The share card is the site's (app/opengraph-image.tsx).
 */
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: SITE_URL,
    languages: { ...Object.fromEntries(REGION_LIST.map((r) => [r.hreflang, `${SITE_URL}/${r.region}`])), "x-default": `${SITE_URL}/` },
  },
  openGraph: { url: SITE_URL, siteName: SITE_NAME, type: "website", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// The hero's ways in, built for the default region (SoftWaysIn moves them to the visitor's): six tiles, never products. The sixth
// is Pre-orders (the release calendar, with what stores have open for pre-order): the "Coming soon" block that sat on this page until
// 2026-11-13 is gone, and the owner wanted it short, not unreachable, so pre-orders stay one tap from the hero. Every set is in the
// header's Sets menu on this same page.
const HERO_LINKS: Way[] = [
  { href: sectionHref(X_DEFAULT_REGION, "boosterBoxes"), label: "Play booster boxes", icon: "box" },
  { href: sectionHref(X_DEFAULT_REGION, "cases"), label: "Cases", icon: "bundle" },
  { href: sectionHref(X_DEFAULT_REGION, "collectorBoxes"), label: "Collector boxes", icon: "collector" },
  { href: sectionHref(X_DEFAULT_REGION, "commanderDecks"), label: "Commander decks", icon: "deck" },
  { href: sectionHref(X_DEFAULT_REGION, "deals"), label: "Deals", icon: "tag" },
  { href: sectionHref(X_DEFAULT_REGION, "releases"), label: "Pre-orders", icon: "calendar" },
];

export default async function Landing() {
  // The phone dock's TCGplayer tiles, as on the region pages (this page is force-dynamic: read per request, never at build).
  const [adTiles, railTiles, gutterTiles] = await Promise.all([landingAdTiles().catch(() => []), landingRailTiles().catch(() => []), landingGutterTiles().catch(() => [])]);
  // The default region's ten, from the public data files: the server HTML is already filled. The banner's TCGplayer half (the
  // newest sets' sealed products, from the same files); its eBay half is fetched in the browser.
  const [initialPicks, tcgTiles, line, regionDeals] = await Promise.all([regionPicks(X_DEFAULT_REGION).catch(() => []), landingTcgTiles().catch(() => []), homeLine(REGIONS[X_DEFAULT_REGION]).catch(() => []), Promise.all(REGION_LIST.map((x) => dealsInMarket(x.market, { take: 24 }).catch(() => [])))]);
  // Boxing Day (owner, 2026-12-25: "more fancy and more ads"): the same red band as the region homes, in the US.
  const us = REGIONS[X_DEFAULT_REGION];
  const cases = await Promise.all(REGION_LIST.map((x) => homeCases(x.market).catch(() => [])));
  const [tries, stories, pics] = await Promise.all([heroTries(X_DEFAULT_REGION), homeStories(REGION_LIST.map((x) => x.region)), homePics(X_DEFAULT_REGION)]);
  const push = boxingPush();
  // Boxing Day per region (owner, 2026-12-25: "the boxing day deals should also be region agnostic ... right now it says US for all
  // regions"): one band per region from its own stores; the visitor's is shown (SoftRegionSlot). The dearer deals first; when fewer
  // than three clear the feature floor, the rest follow, so the band still shows.
  const boxingBy = REGION_LIST.map((x, i) => {
    const all = regionDeals[i] ?? [];
    const worthy = all.filter((p) => featureWorthy(p.lowestPriceCents, x.market));
    const top = rankCards(priciestFirst(worthy.length >= 3 ? worthy : [...worthy, ...all.filter((p) => !worthy.includes(p))], x.market, (p) => (p.medianOpenCents ?? 0) - (p.lowestPriceCents ?? 0))).slice(0, 8);
    return { r: x, all, top };
  });
  const boxingSlots = (part: "band" | "rest", className?: string) =>
    Object.fromEntries(
      boxingBy.map(({ r, all, top }) => [r.region, push ? <BoxingDayDeals part={part} r={r} push={push} deals={top} total={all.length} capped={all.length >= 24} tiles={tcgTiles} href={`/${r.region}/boxing-day`} className={className} /> : null]),
    );
  return (
    <div className="home-flow">
      {/* The hero (owner, 2026-11-13: "get rid of the products on the hero"; it reverses the 2026-11-08 featured cards): the words,
          the search, the region row and six ways in, centred. Same h1, same search form. Nothing else lives here: no stat chips, no
          creators button (it is in the Guides menu), no product. The Christmas gift guide is its one small line, in season. */}
      {/* Boxing Day at the very top (owner, 2026-12-25: "the Boxing Day stuff, it should go at the top"); its deals and ad tiles stay lower. */}
      {push && <SoftRegionSlot slots={boxingSlots("band", "page mt-3")} />}
      <Hero
        art={heroArt()}
        sign={<GiveawaySign />}
        ad={<SoftHeroAd tiles={adTiles} />}
        hand={<SoftHeroHand initial={initialPicks.slice(0, HAND)} />}
        ways={<SoftWaysIn links={HERO_LINKS} />}
      >
        <div className="max-md:hidden">
          <ChristmasGifts />
        </div>
        <CompareTag>Price comparison site · {STORES.length} stores</CompareTag>
        <h1 className="hero-h1 hero-h1-long rise-solid">
          MTG booster box, bundle &amp; Commander deck prices, <span className="text-brand">cheapest first.</span>
        </h1>
        {/* Today's price first (lib/home-line.ts, 2026-12-22): the page an assistant opens most said how many stores, never a price. */}
        <HomeLine initial={line}>
          {SITE_NAME} reads {STORES.length} stores in {REGION_LIST.length} regions. Free, no sign-up.
        </HomeLine>
        {/* The header's search with its suggestions, big, for the visitor's region (owner, 2026-12-28). Without script it is a plain GET form. */}
        <div className="hero-search rise" style={riseAt(2)}>
          <SoftHeroSearchBox />
          <SearchTries words={tries} />
        </div>
        {/* Phones get the title, the search and the ways in only (owner, 2026-12-21: "a search bar and 21 things I could click" before
            any product): the gift line and Penny stay md and up. The region row is
            back on phones as one line (owner, 2027-01-01), globals.css `region-strip`. */}
        <div className="region-strip">
          <RegionChips className="hero-regions rise mt-6 justify-center" style={riseAt(3)} />
        </div>
        <AppStoreBadge place="hero" className="mt-4 text-center" />
      </Hero>
      {/* The ads right under the hero, the page's full width (owner, 2026-12-28: "the very, very top … right under the hero"). */}
      <SoftBrowseAds tiles={adTiles} />
      {/* Our other flagship card sites, one thin row (owner, 2026-12-17; components/FlagshipSisters.tsx). */}
      <FlagshipSisters className="mt-4 max-md:hidden" />
      {/* A free day of Premium for coming back (owner, 2026-12-30; components/plans/DayBar.tsx): one slim row, as tall in every state. */}
      <div className="page"><DayBar place="home" className="pl-daily-home pl-daily-gap" /></div>
      {/* What got cheaper or came back since a member's last visit (owner, 2027-01-01; components/account/SinceHome.tsx): browser only. */}
      <SinceHome className="page mb-7" />
      {/* The one section of moving prices, in the visitor's region (owner, 2026-12-28: "have all of that inside the see what's moving before you
          buy"), in the place of the products grid (now below the guides) and the Premium block. */}
      <HomeMoving data={Object.fromEntries(REGION_LIST.map((x, i) => [x.region, { cases: cases[i], deals: rankCards(regionDeals[i] ?? []) }]))} className="page mt-8 sm:mt-10" />
      {push && (
        <div className="page mt-8 max-w-5xl">
          <SoftRegionSlot slots={boxingSlots("rest")} />
        </div>
      )}

      {/* The page's one ad block, below the products (owner, 2026-11-19: ads that can hurt indexing out, the rest placed lower; it
          sat under the hero from 2026-11-17): the eBay + TCGplayer banner pair, labelled Ad, browser-only with its height reserved. */}
      <div className="page mt-8 max-w-5xl">
        <RailTilesProvider tiles={gutterTiles}>
          <LandingAds tcg={tcgTiles} home={!push} />
          <TakeoverTcgFeed tiles={remix(uniqueTiles([...railTiles, ...tcgTiles]))} />
        </RailTilesProvider>
      </div>

      {/* Guides and price analysis, right after the products and the one ad block (owner, 2026-12-20). */}
      <div className="page">
        <HomeGuides r={REGIONS[X_DEFAULT_REGION]} guides={homeGuides(X_DEFAULT_REGION)} />
      </div>

      {/* The region's ten most stocked, below the moving prices since 2026-12-28 (owner: boxes first "doesn't draw people in"). Everything here
          is server-rendered. */}
      <div className="home-shelf reveal mt-16 sm:mt-24">
        <HomeRegionGrid initial={initialPicks} />
      </div>
      <div className="home-new page mt-6">
        <NewCardsStrip />
      </div>

      {/* What the site does, shown while the page scrolls: after the ads, the prices and the guides, which stay the page's
          main focus (owner, 2026-12-29). */}
      <HomeStory stories={stories} pics={pics} className="page mt-16 sm:mt-24" />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([{ href: "/", label: SITE_NAME }])) }} />
      {/* The phone dock (below 1280px, after a scroll), browser-only, in the visitor's region (components/SideAds.tsx; the side rails
          that shared the file were removed 2026-11-13; owner 2026-11-06: "the home page must have this as well"). */}
      <SoftSideAds tiles={railTiles} />
      {/* The gutter ads (owner, 2026-11-25): two labelled TCGplayer tiles in each empty side of a wide window, from 1440px (owner, 2026-12-06). */}
      <SoftGutterAds tiles={gutterTiles} />
    </div>
  );
}
