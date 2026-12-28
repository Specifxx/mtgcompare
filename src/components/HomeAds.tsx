"use client";

import { useMemo } from "react";
import { ebayRetailerForHref, ebaySearchUrl, REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, tcgplayerSearchUrl, tilePlacement, type Placement } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import { CORE_QUIET } from "@/lib/core-quiet";
import type { TcgplayerTile } from "@/lib/data";
import { formatPrice } from "@/lib/ebay-context";
import { thumb } from "@/lib/images";
import { BROWSE_MAX } from "@/lib/home-ads";
import type { Region } from "@/lib/regions";
import { useListings } from "./EbayStrip";
import { BrowseAdsView, HeroAdView, type AdLink, type AdSide, type AdTile } from "./HomeAdsKit";
import { OutboundLink } from "./OutboundLink";
import { useSoftRegion } from "./RegionSuggest";

// This site's half of the home ads (HomeAdsKit.tsx draws them): TCGplayer's tiles come with the page, eBay's are the listings our daily
// import already holds (useListings: no eBay call). With none, the eBay card shows the same products as plain eBay searches, no price.
// TCGplayer prices stay in US$. Never Amazon, never a store row, a best price or a deal. DECISIONS.md, 2026-12-28.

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
const ebaySearchTile = (t: TcgplayerTile, region: Region, p: Placement): AdTile => ({ key: `s${t.slug}`, href: ebaySearchUrl(t.name, region, p), img: thumb(t.imageUrl, 400) ?? t.imageUrl, name: t.name, price: null });

/** The site's sealed eBay listings for this region, as tiles; the hero's one is the first, the row's the rest. */
function useEbayTiles(region: Region, placement: Placement, tiles: readonly TcgplayerTile[]) {
  const { ref, state } = useListings({ region, context: "sealed", placement, min: 1, eager: true });
  const live: AdTile[] = state.status === "ready" ? state.a.items.map((i) => ({ key: `e${i.id}`, href: i.href, img: i.imageUrl, name: i.title, price: region === "us" ? formatPrice(i.price).replace(/^US\$/, "$") : formatPrice(i.price) })) : [];
  const sealed = tiles.filter((t) => t.kind !== "single");
  return { ref, waiting: state.status === "idle", live, search: sealed.map((t) => ebaySearchTile(t, region, placement)) };
}

/** Boxes, bundles and packs before cases: nobody is met by a US$1,000 case first, and a cut-off name would hide that it is one. */
const casesLast = <T,>(rows: readonly T[], name: (row: T) => string): T[] => {
  const isCase = (row: T) => /\bcase\b/i.test(name(row));
  return [...rows.filter((row) => !isCase(row)), ...rows.filter(isCase)];
};

const linkFor = (region: Region, tcg: Placement, ebay: Placement): AdLink =>
  function A({ shop, href, placement, className, label, children }) {
    return (
      <OutboundLink href={href} rel={REL_SPONSORED} retailer={shop === "tcg" ? TCGPLAYER_RETAILER : ebayRetailerForHref(href, region)} placement={(placement as Placement | undefined) ?? (shop === "tcg" ? tcg : ebay)} className={className} aria-label={label}>
        {children}
      </OutboundLink>
    );
  };

export function BrowseAds({ region, tiles }: { region: Region; tiles: TcgplayerTile[] }) {
  const e = useEbayTiles(region, BROWSE_EBAY, tiles);
  const A = useMemo(() => linkFor(region, BROWSE_TCG, BROWSE_EBAY), [region]);
  if (CORE_QUIET) return null;
  // eBay's first listing is in the hero, so its row starts at the next one.
  const rest = casesLast(e.live.slice(1), (t) => t.name);
  const tcg: AdSide = {
    title: `Browse ${GAME} on TCGplayer`,
    sub: region === "us" ? "Market prices today" : "Prices in US$",
    cta: "Shop TCGplayer",
    href: tcgplayerSearchUrl("", region, BROWSE_TCG),
    tiles: casesLast(tiles, (t) => t.name).slice(0, BROWSE_MAX).map((t) => tcgTile(t, region, BROWSE_TCG)),
  };
  const ebay: AdSide = {
    title: `Live ${GAME} listings on eBay`,
    sub: rest.length >= 3 ? "Buy It Now prices" : "Sealed boxes, packs and more",
    cta: "Shop eBay",
    href: ebaySearchUrl("", region, BROWSE_EBAY),
    tiles: rest.length >= 3 ? rest : e.search.slice(1),
  };
  return (
    <div ref={e.ref}>
      <BrowseAdsView tcg={tcg} ebay={ebay} A={A} />
    </div>
  );
}

export function HeroAd({ region, tiles }: { region: Region; tiles: TcgplayerTile[] }) {
  const e = useEbayTiles(region, HERO_EBAY, tiles);
  const A = useMemo(() => linkFor(region, HERO_TCG, HERO_EBAY), [region]);
  if (CORE_QUIET) return null;
  // A box most people would buy, not a four-figure case: the most viewed sealed product at US$40 to US$500.
  const sealed = tiles.filter((t) => t.kind !== "single");
  const box = sealed.find((t) => t.priceCents >= 4000 && t.priceCents <= 50000) ?? sealed[0];
  return (
    <div ref={e.ref} className="contents">
      <HeroAdView tcg={box ? tcgTile(box, region, HERO_TCG) : null} ebay={e.waiting ? null : (e.live[0] ?? e.search[1] ?? null)} A={A} />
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
