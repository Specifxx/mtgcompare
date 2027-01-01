import { SponsorAds } from "@/components/advertise/SponsorAds";
import { LayoutInlineAds } from "@/components/InlineAds";
import { boxFirstTiles, hotSingleTiles, listedSetCodes, railTcgplayerTiles, tcgplayerTiles, withSingles, type TcgplayerTile } from "@/lib/data";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HolidayStrip } from "@/components/HolidayStrip";
import { SideAds } from "@/components/SideAds";
import { GutterAds } from "@/components/GutterAds";
import { RailTilesProvider } from "@/components/RailTiles";
import { TakeoverTcgFeed } from "@/components/TakeoverTcgFeed";
import { regionOrNotFound } from "@/lib/regions";
import { uniqueTiles } from "@/lib/ad-singles";
import { leadCase } from "@/lib/case-first";

// Nothing here is prerendered at build: every region page is force-dynamic and kept by Vercel's CDN
// (next.config.js, CDN_PAGES; ISR until 2026-10-17). A build must not depend on the database being
// reachable — when Rift Compare's database ran out of transfer, every deploy failed until it was replaced.

// The 404 here is not enough on its own: a page's generateMetadata and body run
// alongside the layout, so every page under [region] resolves its region the
// same way before touching anything else (/terms, /foo and /AU used to 500).
export default async function RegionLayout({ children, params }: { children: React.ReactNode; params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  // The pre-footer TCGplayer strip's products: read at request time (pages are force-dynamic), never at build; a failure shows none.
  // The sets with a product here, so the menus and footer never link a set page that would 404 (lib/release.ts menuSets); a
  // failed read links every set, as before.
  const [tcg, popular, listed] = await Promise.all([
    tcgplayerTiles().catch((): TcgplayerTile[] => []),
    railTcgplayerTiles(120).catch((): TcgplayerTile[] => []),
    listedSetCodes(r.market).catch(() => null),
  ]);
  const pool = popular.slice(0, 30);
  // The most looked-at case, which the thirty rarely hold: the new-visitor pop-up leads with it (lib/welcome-tcg.ts; owner, 2026-12-31).
  const bigCase = leadCase(popular, (t) => t.name, (t) => t.priceCents);
  // The rails and phone strips: boxes and cases first (lib/sealed-rank.ts, owner 2026-12-18), 20 so a set page can pin its own.
  // The takeover keeps its own feed: the most popular ten, as before.
  // One tile in three is a hot single card (owner, 2026-12-19; lib/ad-singles.ts): the chase cards of the sets people view most.
  const singles = hotSingleTiles(pool);
  const rail = withSingles(boxFirstTiles(pool, 20), singles);
  const strip = withSingles(tcg, singles);
  return (
    <>
      <Header region={r.region} listed={listed} />
      <HolidayStrip region={r.region} />
      {/* ONE navigation since 2026-11-13 (owner: "we're making things too complicated"): the header. The sidebar that repeated its
          menus down the left of every desktop page is gone; the page is one centred column. */}
      <main id="main" className="relative min-h-[100svh] min-w-0 flex-1">
        {/* The rails' tiles reach the phone TCGplayer strip that InlineAds draws (owner, 2026-12-08). */}
        <RailTilesProvider tiles={rail}>
        {children}
        {/* The two ad banners sit BELOW the content of every region page without a spot of its own (owner, 2026-11-19: "all the ads
            that can negatively impact our indexing let's remove and have more strategically placed ads"). The server HTML holds the
            banners at their final height (components/InlineAds.tsx). The legal pages are not under [region]. */}
        <div className="page">
          <LayoutInlineAds region={r.region} tiles={strip} />
        </div>
        {/* The gutter ads (owner, 2026-11-25): two labelled TCGplayer tiles in each empty side of a wide window, from 1440px (owner, 2026-12-06),
            most popular first at the top of both sides (owner, 2026-12-08: railTcgplayerTiles). */}
        <GutterAds region={r.region} tiles={rail} />
        {/* Advertisers' box (owner, 2026-12-07): approved company ads, drawn in the browser; nothing while there are none. */}
        <SponsorAds site="mtg" />
        {/* The takeover pop-up's TCGplayer tiles (version 4, owner 2026-12-15): the rails' most popular first, then the strip's. */}
        <TakeoverTcgFeed tiles={withSingles(uniqueTiles([...pool.slice(0, 10), ...(bigCase ? [bigCase] : []), ...tcg]), singles)} />
        </RailTilesProvider>
      </main>
      <Footer region={r.region} listed={listed} />
      {/* Narrow screens only, drawn in the browser after a scroll: the phone dock (components/SideAds.tsx, AdDock.tsx). The side rails are gone
          (2026-11-13). Nothing in the server HTML. */}
      <SideAds region={r.region} tiles={strip} />
    </>
  );
}
