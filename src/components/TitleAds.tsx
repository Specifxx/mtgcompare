"use client";
// TCGplayer's listings right under a page's title (owner, 2026-12-30: "Why are the TCGPlayer ads listings at the bottom of every page. They
// should be higher up or on the sides"). From GUTTER_MIN up they stand down both sides (GutterAds); at every narrower width, phones,
// tablets and small laptops, this one compact strip leads the page, and the page has no second block below its content
// (LayoutInlineAds looks for [data-title-ads]). Never above the title: the banner there went for good on 21 December.
//
//   • The rails' own picks (useRailTiles: sealed and hot singles, most popular first), or the page's own set first where it hands them over.
//   • Small "Ad" pill, rel sponsored, placement `phone-tcg-top`. TCGplayer only, prices in US$. Not a pop-up, never pinned to the screen.
//   • Browser only: the server HTML holds an empty box of its exact height, so nothing moves (CLS 0) and no crawler reads an ad.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerSearchUrl, type Placement } from "@/lib/affiliate";
import { CORE_QUIET } from "@/lib/core-quiet";
import type { TcgplayerTile } from "@/lib/data";
import { isRegion } from "@/lib/regions";
import { ABOUT_MIN, PHONE_TCG_HIDE, PHONE_TCG_MAX, phoneTcgTiles, type AdAbout } from "./InlineAds";
import { OutboundLink } from "./OutboundLink";
import { useRailTiles } from "./RailTiles";
import { useSoftRegion } from "./RegionSuggest";

/** The off switch: with it false the block below the content draws again. */
export const TITLE_ADS_ON: boolean = true;
/** Padding 16 + head 20 + gap 6 + tiles 120. */
export const TITLE_ADS_H = 162;
const TOP: Placement = "phone-tcg-top";

export function TitleAds({ tiles, about, className = "mt-5" }: { tiles?: TcgplayerTile[]; about?: AdAbout | null; className?: string }) {
  const rail = useRailTiles();
  const soft = useSoftRegion();
  const seg = usePathname()?.split("/")[1];
  const region = isRegion(seg) ? seg : soft;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!TITLE_ADS_ON || CORE_QUIET) return null;
  const box = `${PHONE_TCG_HIDE} ${className}`;
  const own = tiles && tiles.length >= 2 ? tiles : null;
  const source = own ?? rail;
  // Null: the tiles are still on their way (the pages with no region ask for theirs in the browser), so the box keeps its height.
  if (!mounted || source === null) return <div data-title-ads aria-hidden="true" className={box} style={{ height: TITLE_ADS_H }} />;
  const items = phoneTcgTiles(source, region, TOP);
  if (items.length === 0) return null;
  const named = about && source.slice(0, PHONE_TCG_MAX).filter((t) => t.set === about.slug).length >= ABOUT_MIN ? about.name : "Top picks";
  return (
    <section role="group" aria-label="Ad: popular sealed and singles on TCGplayer" data-title-ads data-inline-ad data-ad={TOP} className={`promo-box flex min-w-0 flex-col p-2 ${box}`} style={{ height: TITLE_ADS_H }}>
      <div className="flex h-5 shrink-0 items-center gap-1.5">
        <span className="ad-pill">Ad</span>
        <span className="min-w-0 flex-1 truncate text-xs font-bold leading-tight text-ink">
          {named} · TCGplayer{region === "us" ? "" : " · in US$"}
        </span>
        <OutboundLink href={tcgplayerSearchUrl("", region, TOP)} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={TOP} className="shrink-0 text-[11px] font-semibold text-ink hover:underline">
          Shop →
        </OutboundLink>
      </div>
      <ul role="list" className="scroller mt-1.5 h-[120px] gap-2">
        {items.map((t, i) => (
          <li key={t.key} className="w-[84px] shrink-0 sm:w-auto sm:min-w-[84px] sm:flex-1">
            <OutboundLink href={t.href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={t.placement ?? TOP} title={`${t.title} · ${t.price}`} className="group flex h-[120px] flex-col rounded-lg border border-line bg-surface p-1">
              <span className="plate relative block h-[74px] w-full shrink-0 overflow-hidden rounded-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.img} alt={t.title} width={76} height={74} loading={i < 3 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain p-0.5" />
              </span>
              <span className="mt-1 block h-[14px] truncate text-[10px] font-semibold leading-[14px]">{t.title}</span>
              <span className="tabular block h-4 truncate text-xs font-bold leading-4">{t.price}</span>
              <span className="sr-only">, on TCGplayer</span>
            </OutboundLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
