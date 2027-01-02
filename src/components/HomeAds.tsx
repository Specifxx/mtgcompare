"use client";

import { useMemo } from "react";
import { ebayRetailerForHref, ebaySearchUrl, REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, tcgplayerSearchUrl, tilePlacement, type Placement } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import { CORE_QUIET } from "@/lib/core-quiet";
import type { TcgplayerTile } from "@/lib/data";
import { thumb } from "@/lib/images";
import { BROWSE_MAX } from "@/lib/home-ads";
import type { Region } from "@/lib/regions";
import { casesFirst, isCaseName, leadCase } from "@/lib/case-first";
import { useEbayTiles } from "./ebay-tiles";
import { BrowseAdsView, HeroAdView, type AdLink, type AdSide, type AdTile } from "./HomeAdsKit";
import { OutboundLink } from "./OutboundLink";
import { ownEbayTiles, ownTcgTile, useOpened, type OwnListings } from "./own-listings";
import { useSoftRegion } from "./RegionSuggest";

// This site's half of the home ads (HomeAdsKit.tsx draws them): TCGplayer's tiles come with the page, eBay's are the listings our daily
// import already holds (useListings: no eBay call). With none, the eBay card shows the same products as plain eBay searches, no price.
// TCGplayer prices stay in US$. Never Amazon, never a store row, a best price or a deal. DECISIONS.md, 2026-12-28.
// A visitor who has opened a product sees THAT product's own live listings first (own-listings.ts, 2027-01-02): the hero holds its two
// prices, TCGplayer's and eBay's, and the two cards open with its other listings and the other products they opened.

const GAME = "Magic";
const BROWSE_TCG: Placement = "home-browse-tcg";
const BROWSE_EBAY: Placement = "home-browse-ebay";
const HERO_TCG: Placement = "home-hero-tcg";
const HERO_EBAY: Placement = "home-hero-ebay";

const tcgTile = (t: TcgplayerTile, region: Region, p: Placement): AdTile => ({
  key: `t${t.slug}`,
  href: tcgplayerAffiliateUrl(t.url, region, tilePlacement(p, t)),
  img: thumb(t.imageUrl, 400) ?? t.imageUrl,
  name: t.name,
  price: tcgAdPrice(t.priceCents, region),
  placement: tilePlacement(p, t),
});

const linkFor = (region: Region, tcg: Placement, ebay: Placement): AdLink =>
  function A({ shop, href, placement, className, label, children }) {
    return (
      <OutboundLink href={href} rel={REL_SPONSORED} retailer={shop === "tcg" ? TCGPLAYER_RETAILER : ebayRetailerForHref(href, region)} placement={(placement as Placement | undefined) ?? (shop === "tcg" ? tcg : ebay)} className={className} aria-label={label}>
        {children}
      </OutboundLink>
    );
  };

/** eBay's half of the hero: a live case, else the first live listing. */
const heroEbay = (live: readonly AdTile[]): AdTile | null => leadCase(live, (t) => t.name) ?? live[0] ?? null;

/** What the two cards open with for a visitor who opened something; the hero already holds the newest one's first listings. Pure. */
export function openedRows(opened: readonly OwnListings[], region: Region): { tcg: AdTile[]; ebay: AdTile[] } {
  const [lead, ...others] = opened;
  if (!lead) return { tcg: [], ebay: [] };
  return {
    tcg: others.flatMap((o) => ownTcgTile(o, region, BROWSE_TCG) ?? []),
    ebay: [...ownEbayTiles(lead).slice(1), ...others.flatMap((o) => ownEbayTiles(o).slice(0, 1))],
  };
}

export function BrowseAds({ region, tiles }: { region: Region; tiles: TcgplayerTile[] }) {
  const e = useEbayTiles(region, BROWSE_EBAY, tiles);
  const opened = useOpened(region);
  const A = useMemo(() => linkFor(region, BROWSE_TCG, BROWSE_EBAY), [region]);
  if (CORE_QUIET) return null;
  const mine = openedRows(opened ?? [], region);
  const theirs = new Set((opened ?? []).map((o) => o.slug));
  const taken = new Set((opened ?? []).flatMap((o) => ownEbayTiles(o).map((t) => t.key)));
  // Cases first, a box between each (owner, 2026-12-31; lib/case-first.ts). The hero's own listing is not shown a second time.
  const first = heroEbay(e.live);
  const rest = casesFirst(e.live.filter((t) => t !== first && !taken.has(t.key)), (t) => t.name);
  const tcg: AdSide = {
    title: `Browse ${GAME} on TCGplayer`,
    sub: `${mine.tcg.length ? "What you opened first" : "Market prices today"}${region === "us" ? "" : ", in US$"}`,
    cta: "Shop TCGplayer",
    href: tcgplayerSearchUrl("", region, BROWSE_TCG),
    tiles: [...mine.tcg, ...casesFirst(tiles.filter((t) => !theirs.has(t.slug)), (t) => t.name, (t) => t.priceCents).map((t) => tcgTile(t, region, BROWSE_TCG))].slice(0, BROWSE_MAX),
  };
  const ebay: AdSide = {
    title: `Live ${GAME} listings on eBay`,
    sub: mine.ebay.length ? "What you opened first" : rest.length >= 3 ? "Buy It Now prices" : "Sealed boxes, packs and more",
    cta: "Shop eBay",
    href: ebaySearchUrl("", region, BROWSE_EBAY),
    tiles: [...mine.ebay, ...(rest.length >= 3 ? rest : casesFirst(e.search, (t) => t.name))].slice(0, BROWSE_MAX),
  };
  return (
    <div ref={e.ref}>
      {/* The box keeps its height while the opened products are read, so no tile changes under a finger. */}
      {opened ? <BrowseAdsView tcg={tcg} ebay={ebay} A={A} /> : <div className="ha-browse" />}
    </div>
  );
}

export function HeroAd({ region, tiles }: { region: Region; tiles: TcgplayerTile[] }) {
  const e = useEbayTiles(region, HERO_EBAY, tiles);
  const opened = useOpened(region);
  const A = useMemo(() => linkFor(region, HERO_TCG, HERO_EBAY), [region]);
  if (CORE_QUIET) return null;
  // One sealed case and one box (owner, 2026-12-31: "Cases first as well. Big ticket items"): the case is eBay's while the import holds a
  // live listing of one, else TCGplayer's; the box is the most viewed at US$40 to US$500.
  const sealed = tiles.filter((t) => t.kind !== "single");
  const boxes = sealed.filter((t) => !isCaseName(t.name));
  const box = boxes.find((t) => t.priceCents >= 4000 && t.priceCents <= 50000) ?? boxes[0] ?? sealed[0];
  const live = heroEbay(e.live);
  const lead = opened?.[0];
  const ownTcg = lead ? ownTcgTile(lead, region, HERO_TCG) : null;
  // Its own name and photo, the ones this visitor just saw, rather than the seller's.
  const ownEbay = lead?.ebay[0] ? { ...ownEbayTiles(lead)[0], name: lead.name, img: lead.img } : null;
  const wait = e.waiting || opened === null;
  const mine = e.waiting || (live && isCaseName(live.name)) ? box : (leadCase(sealed, (t) => t.name, (t) => t.priceCents) ?? box);
  return (
    <div ref={e.ref} className="contents">
      <HeroAdView
        tcg={wait ? null : (ownTcg ?? (mine ? tcgTile(mine, region, HERO_TCG) : null))}
        ebay={wait ? null : (ownEbay ?? live ?? e.search.find((t) => t.key !== `s${mine?.slug}` && !isCaseName(t.name)) ?? null)}
        A={A}
      />
    </div>
  );
}

/** The landing page's, in the visitor's suggested or picked region (the default until known). */
export function SoftBrowseAds({ tiles }: { tiles: TcgplayerTile[] }) {
  const region = useSoftRegion();
  return <BrowseAds key={region} region={region} tiles={tiles} />;
}
export function SoftHeroAd({ tiles }: { tiles: TcgplayerTile[] }) {
  const region = useSoftRegion();
  return <HeroAd key={region} region={region} tiles={tiles} />;
}
