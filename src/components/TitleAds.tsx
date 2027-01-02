"use client";
// TCGplayer's and eBay's listings, taking turns with TCGplayer first (owner, 2027-01-02: "number 1 TCG Player, number 2 would be eBay"), right under a
// page's title (owner, 2026-12-30: "Why are the TCGPlayer ads listings at the bottom of every page. They
// should be higher up or on the sides"). From GUTTER_MIN up they stand down both sides (GutterAds); at every narrower width, phones,
// tablets and small laptops, this one compact strip leads the page, and the page has no second block below its content
// (the layout's own block under the content went on 2 January 2027). Never above the title: the banner there went for good on 21 December.
//
//   • The rails' own picks (useRailTiles: sealed and hot singles, most popular first), or the page's own set first where it hands them over.
//   • Small "Ad" pill, rel sponsored, placements `title-ebay` and `phone-tcg-top`. TCGplayer's prices in US$. eBay's tiles
//     are listings the daily import holds (components/ebay-tiles.ts: no eBay call), or the page's own set as searches with no price. Not a pop-up, never pinned to the screen.
//   • Browser only: the server HTML holds an empty box of its exact height, so nothing moves (CLS 0) and no crawler reads an ad.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ebayRetailerForHref, REL_SPONSORED, TCGPLAYER_RETAILER, type Placement } from "@/lib/affiliate";
import { CORE_QUIET } from "@/lib/core-quiet";
import type { TcgplayerTile } from "@/lib/data";
import { isRegion, type Region } from "@/lib/regions";
import { ABOUT_MIN, PHONE_TCG_HIDE, PHONE_TCG_MAX, phoneTcgTiles, type AdAbout } from "./InlineAds";
import { casesFirst } from "@/lib/case-first";
import { CaseTag } from "./CaseTag";
import { takeTurns, useEbayTiles } from "./ebay-tiles";
import { OutboundLink } from "./OutboundLink";
import { useRailTiles } from "./RailTiles";
import { useSoftRegion } from "./RegionSuggest";

/** The off switch: */
export const TITLE_ADS_ON: boolean = true;
/** Padding 16 + head 20 + gap 6 + tiles 120. */
export const TITLE_ADS_H = 162;
const TOP: Placement = "phone-tcg-top";
const EBAY: Placement = "title-ebay";
/** Tiles from each shop. */
const EACH = PHONE_TCG_MAX / 2;

/** A page with no region has no layout tiles: asked of /api/ad-tiles once per page load (the CDN keeps the answer six hours). */
let asked: Promise<TcgplayerTile[]> | null = null;
function useSiteTiles(given: TcgplayerTile[] | null): TcgplayerTile[] | null {
  const [site, setSite] = useState<TcgplayerTile[] | null>(null);
  useEffect(() => {
    if (given) return;
    let live = true;
    asked ??= fetch("/api/ad-tiles")
      .then((r) => (r.ok ? r.json() : {}))
      .then((j: { rail?: TcgplayerTile[] }) => (Array.isArray(j.rail) ? j.rail : []))
      .catch(() => []);
    asked.then((t) => live && setSite(t));
    return () => {
      live = false;
    };
  }, [given]);
  return given ?? site;
}

export function TitleAds({ tiles, about, className = "mt-5" }: { tiles?: TcgplayerTile[]; about?: AdAbout | null; className?: string }) {
  const given = useRailTiles();
  const rail = useSiteTiles(given);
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
  const named = about && source.slice(0, PHONE_TCG_MAX).filter((t) => t.set === about.slug).length >= ABOUT_MIN ? about.name : "Top picks";
  return <Strip source={source} region={region} named={named} own={named !== "Top picks"} box={box} />;
}

function Strip({ source, region, named, own, box }: { source: TcgplayerTile[]; region: Region; named: string; own: boolean; box: string }) {
  const e = useEbayTiles(region, EBAY, source);
  if (e.waiting) return <div data-title-ads aria-hidden="true" className={box} style={{ height: TITLE_ADS_H }} />;
  // A set's own page keeps to that set: its products on eBay as searches. Elsewhere the listings themselves, with their prices.
  const live = casesFirst(e.live, (t) => t.name);
  const ebay = (!own && live.length >= EACH ? live : e.search).slice(0, EACH);
  // A search tile is one of TCGplayer's own products, so those are not shown a second time.
  const twice = new Set(ebay.map((t) => t.key));
  const tcg = phoneTcgTiles(source.filter((t) => !twice.has(`s${t.slug}`)), region, TOP).slice(0, PHONE_TCG_MAX - ebay.length);
  const items = takeTurns(
    tcg.map((t) => ({ shop: "tcg" as const, key: t.key, href: t.href, img: t.img, title: t.title, price: t.price as string | null, placement: t.placement ?? TOP })),
    ebay.map((t) => ({ shop: "ebay" as const, key: t.key, href: t.href, img: t.img, title: t.name, price: t.price, placement: EBAY })),
  );
  if (items.length < 2) return null;
  return (
    <section role="group" aria-label="Ad: popular sealed and singles on TCGplayer and eBay" data-title-ads data-inline-ad data-ad={TOP} className={`promo-box flex min-w-0 flex-col p-2 ${box}`} style={{ height: TITLE_ADS_H }}>
      <div className="flex h-5 shrink-0 items-center gap-1.5">
        <span className="ad-pill">Ad</span>
        <span className="min-w-0 flex-1 truncate text-xs font-bold leading-tight text-ink">
          {named} · TCGplayer and eBay{region === "us" ? "" : "; TCGplayer in US$"}
        </span>
      </div>
      <ul role="list" className="scroller mt-1.5 h-[120px] gap-2">
        {items.map((t, i) => (
          <li key={t.key} className="w-[84px] shrink-0 sm:w-auto sm:min-w-[84px] sm:flex-1">
            <OutboundLink href={t.href} rel={REL_SPONSORED} retailer={t.shop === "ebay" ? ebayRetailerForHref(t.href, region) : TCGPLAYER_RETAILER} placement={t.placement} title={`${t.title}${t.price ? ` · ${t.price}` : ""}`} className="group flex h-[120px] flex-col rounded-lg border border-line bg-surface p-1">
              <span className="plate relative block h-[58px] w-full shrink-0 overflow-hidden rounded-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.img} alt={t.title} width={76} height={58} loading={i < 3 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain p-0.5" />
                <CaseTag name={t.title} />
              </span>
              <span className="mt-1 block h-[14px] truncate text-[10px] font-semibold leading-[14px]">{t.title}</span>
              <span className="tabular block h-4 truncate text-xs font-bold leading-4">{t.price ?? "See price"}</span>
              <span className={`mt-0.5 block h-[14px] truncate rounded-sm text-center text-[10px] font-bold leading-[14px] ${t.shop === "tcg" ? "bg-[#1f6fe5] text-white" : "bg-raised text-ink"}`}>{t.shop === "ebay" ? "eBay" : "TCGplayer"}</span>
            </OutboundLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
