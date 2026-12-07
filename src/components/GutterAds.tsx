"use client";
// The side rails (owner, 2026-12-06: "a couple of cards or sealed products in rectangles on the left and right side that kinda blend
// into the background … the Ad disclosure in extremely small fine print … only where there is empty side space"). Two TCGplayer tiles
// on the left and two on the right of a wide window, from the same CDN-held picks the banners and the dock read (one request a page view).
//
//   • Only where it fits: from GUTTER_MIN px wide, sized to the empty space either side of the 1152px page (globals.css `.gutter-ads`),
//     never over the page, the header or the footer. Absolutely placed in the layout's content wrapper, so nothing moves when it mounts (CLS 0).
//   • Browser only: nothing in the server HTML (no SEO change). No card, no border, no background: the tiles take the page's own text colour.
//   • Labelled "Ad" in tiny print, rel sponsored through OutboundLink, placement `gutter-tcg`. TCGplayer only, never Amazon, never eBay.
//     Routes without the banners get none.
// ON since 2026-12-06 (owner). The eBay column of the first rail design is gone: both sides carry TCGplayer tiles.
import { useEffect, useState } from "react";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, type Placement } from "@/lib/affiliate";
import type { TcgplayerTile } from "@/lib/data";
import { money } from "@/lib/format";
import { thumb } from "@/lib/images";
import type { Region } from "@/lib/regions";
import { OutboundLink } from "./OutboundLink";
import { useSoftRegion } from "./RegionSuggest";

/** The narrowest window with room for a rail either side of the page's 1152px content (about 144px each). */
export const GUTTER_MIN = 1440;
/** Up to this many tiles a side, before the split. */
export const GUTTER_TILES = 10;
/** The banners show the first six of each side (InlineAds INLINE_MAX); the rails start after them when enough are left. */
const SKIP = 6;
/** Tiles per side. */
export const PER_SIDE = 5;
const TCG: Placement = "gutter-tcg";

type Item = { key: string; href: string; img: string; title: string; price: string };

/** The tiles after the banner's own, so a page never shows the same product twice side by side; all of them when too few are left. Pure. */
export function pastBanner<T>(tiles: T[]): T[] {
  const rest = tiles.slice(SKIP);
  return (rest.length >= GUTTER_TILES / 2 ? rest : tiles).slice(0, GUTTER_TILES);
}

/** Left then right, sharing the tiles evenly (the left takes the extra one) up to PER_SIDE each, so a short pool never leaves one side empty. Pure. */
export function splitSides<T>(tiles: T[]): { left: T[]; right: T[] } {
  const left = Math.min(PER_SIDE, Math.ceil(tiles.length / 2));
  return { left: tiles.slice(0, left), right: tiles.slice(left, left + PER_SIDE) };
}

/** ON since 2026-12-06 (owner: side rails on the empty wide-screen sides of every TCG compare site). */
export const GUTTER_ADS_ON = true;

export function GutterAds(props: { region: Region; tiles: TcgplayerTile[] }) {
  if (!GUTTER_ADS_ON) return null;
  return <GutterAdsOn {...props} />;
}

function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (document.documentElement.matches(".capacitor-native")) return;
    const mq = window.matchMedia(`(min-width: ${GUTTER_MIN}px)`);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return wide;
}

function GutterAdsOn({ region, tiles }: { region: Region; tiles: TcgplayerTile[] }) {
  const wide = useWide();
  if (!wide) return null;
  const us = region === "us";
  const items: Item[] = pastBanner(tiles).map((t) => ({
    key: `t${t.slug}`,
    href: tcgplayerAffiliateUrl(t.url, region, TCG),
    img: thumb(t.imageUrl, 400) ?? t.imageUrl,
    title: t.name,
    price: us ? money(t.priceCents, "US") : `US${money(t.priceCents, "US")}`,
  }));
  const { left, right } = splitSides(items);
  if (left.length < 1 || right.length < 1) return null;
  return (
    <>
      <Rail side="left" items={left} />
      <Rail side="right" items={right} />
    </>
  );
}

/** The same rails on the pages with no region of their own (the landing page, the blog…), in the visitor's suggested region. */
export function SoftGutterAds({ tiles }: { tiles: TcgplayerTile[] }) {
  const region = useSoftRegion();
  return <GutterAds key={region} region={region} tiles={tiles} />;
}

function Rail({ side, items }: { side: "left" | "right"; items: Item[] }) {
  return (
    <div className={`gutter-ads gutter-ads-${side}`} data-ad="gutter">
      <p className="gutter-ad-label">Ad</p>
      <ul role="list" className="gutter-list">
        {items.map((t) => (
          <li key={t.key}>
            <OutboundLink href={t.href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={TCG} title={`${t.title} · ${t.price}`} className="group block">
              <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.img} alt={t.title} width={160} height={213} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain opacity-90 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="mt-1 line-clamp-1 block text-[11px] leading-4 opacity-70">{t.title}</span>
              <span className="block text-xs font-semibold tabular-nums opacity-80">{t.price}</span>
            </OutboundLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
