"use client";
// The phone top strip (owner, 2026-12-10: "Mobile phone ads for our websites must be near the top … not near the bottom … should appear
// without having to scroll"). Below md (768px) the phone TCGplayer strip of 2026-12-08 sat under the page's content, so a phone saw it
// only after scrolling past everything. It now sits at the top of every region page and the landing page, directly under the header:
//
//   • ONE compact TCGplayer row: the rails' own sealed picks (useRailTiles: most popular first), up to PHONE_TCG_MAX, scrolling sideways,
//     each tile a small photo, name and price. 116px tall, so the page's own heading and content still start in the first screen.
//   • Small "Ad" pill; rel sponsored through OutboundLink under its own placement, `phone-tcg-top`, so its clicks read on their own.
//   • Not a pop-up, never pinned to the screen, no prompt, no Amazon. The server HTML holds an empty box of its exact height, hidden from
//     md up by CSS, so nothing moves when it draws (CLS 0) and no crawler sees an ad unit. The lower strip (InlineAds PhoneTcgAds) now
//     starts at md, so a phone sees one TCGplayer block, not two.
import { useEffect, useState } from "react";
import { AFFILIATE_NOTE_SHORT, REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, tcgplayerSearchUrl, tilePlacement, type Placement } from "@/lib/affiliate";
import type { TcgplayerTile } from "@/lib/data";
import type { Region } from "@/lib/regions";
import { OutboundLink } from "./OutboundLink";
import { PHONE_TCG_ON, phoneTcgTiles } from "./InlineAds";
import { useRailTiles } from "./RailTiles";

/** OFF for good (owner, 2026-12-21: "The top banner ad … adds nothing … we probably should just get rid of it completely"; a visitor's
 *  phone showed a search bar and 21 things to tap before any product). Since 2026-12-27 phones see the one in-page block below the content (InlineAds.tsx). */
export const PHONE_TOP_ON = false;
const TOP: Placement = "phone-tcg-top";
/** The strip's height on a phone: padding 16 + head 20 + gap 6 + row 74. */
export const PHONE_TOP_H = 116;

export function PhoneTopAd({ region, tiles = [], className = "" }: { region: Region; tiles?: TcgplayerTile[]; className?: string }) {
  const rail = useRailTiles();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const source = rail && rail.length >= 2 ? rail : tiles;
  // Known on the server (the tiles are server props): no box at all when there is nothing to show, so nothing collapses either.
  if (!PHONE_TOP_ON || !PHONE_TCG_ON || source.length < 2) return null;
  const box = `page md:hidden ${className}`;
  if (!mounted) return <div aria-hidden="true" data-phone-top className={box}><div style={{ height: PHONE_TOP_H }} /></div>;
  // phoneTcgTiles' order, photo and price; the link under this strip's own placement.
  const items = phoneTcgTiles(source, region).map((t, i) => ({ ...t, href: tcgplayerAffiliateUrl(source[i].url, region, tilePlacement(TOP, source[i])), placement: tilePlacement(TOP, source[i]) }));
  const search = tcgplayerSearchUrl("", region, TOP);
  return (
    <div data-phone-top data-ad={TOP} className={box}>
      <section role="group" aria-label="Ad: popular sealed and singles on TCGplayer" className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-2" style={{ height: PHONE_TOP_H }}>
        <div className="flex h-5 shrink-0 items-center gap-1.5">
          <span className="ad-pill">Ad</span>
          <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink">
            Popular on TCG<span className="text-[#1f6fe5]">player</span>
            {region !== "us" && <span className="font-normal text-muted"> · in US$</span>}
          </span>
          <OutboundLink href={search} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={TOP} className="shrink-0 text-xs font-semibold text-ink underline-offset-2 hover:underline">
            Shop →
          </OutboundLink>
        </div>
        <ul role="list" className="mt-1.5 flex h-[74px] shrink-0 snap-x gap-2 overflow-x-auto overflow-y-hidden">
          {items.map((t, i) => (
            <li key={t.key} className="w-[188px] shrink-0 snap-start">
              <OutboundLink
                href={t.href}
                rel={REL_SPONSORED}
                retailer={TCGPLAYER_RETAILER}
                placement={t.placement}
                title={`${t.title} · ${t.price}`}
                className="flex h-full items-center gap-2 rounded-lg border border-line bg-surface p-1.5 hover:border-ink/40"
              >
                <span className="plate relative block h-[60px] w-[60px] shrink-0 overflow-hidden rounded-md bg-white">
                  <img src={t.img} alt={t.title} width={60} height={60} loading={i < 2 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain p-0.5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="line-clamp-2 text-[11px] font-semibold leading-4 text-ink">{t.title}</span>
                  <span className="tabular mt-0.5 truncate text-sm font-bold">{t.price}</span>
                </span>
                <span className="sr-only">, on TCGplayer. {AFFILIATE_NOTE_SHORT}</span>
              </OutboundLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
