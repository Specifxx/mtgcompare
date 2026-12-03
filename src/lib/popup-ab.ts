"use client";
// THE POP-UP ADVERTISER TEST (owner, 2026-12-03: "change the pop up ad from TCGplayer to eBay listings across all sites and see if
// that gives us more revenue"; an explicit one-off override of the standing "no eBay in pop-ups" rule, for this test only).
//
// A clean 50/50 by visitor, sticky in localStorage `pop-arm` (lib/popup-arm.ts), for the corner card (components/TcgSalePopup.tsx):
//   "tcg"  today's card: TCGplayer's offer and gift ideas (placements tcgplayer-sale-popup / tcgplayer-gift-popup).
//   "ebay" the same slot and rules (once a visit, never while typing, the visit's one prompt), but up to four live eBay listings from
//          the region's chase feed (/api/ebay/<region>?c=chase, the rows the daily import stored: no new eBay call), checked by
//          acceptResponse like every listing strip. Labelled Ad, rel sponsored, eBay's affiliate URL EXACTLY as returned (the
//          rule of lib/affiliate.ts listingHref), so its EPN custom id is the chase feed's, not its own: the arm is told apart by
//          the buy_click placement `ebay-sale-popup`, and by popup_ab. Never Amazon.
// A region with fewer than two listings shows the TCGplayer card and is recorded "ebay_empty".
// Events: `popup_ab {k: "<arm>:shown|click"}` once per card and per click (one property, like bar_test), and for an eBay tile a
// buy_click {retailer, placement: "ebay-sale-popup"}. Window 3-10 Dec in code (POPUP_TEST).
import { usePathname } from "next/navigation";
import { ebayRetailerForHref } from "@/lib/affiliate";
import { acceptResponse, listingsUrl, parseRegion } from "@/lib/ebay-context";
import { track } from "@/lib/track";
import { MAX_TILES, type PopupTile } from "@/lib/popup-arm";

export { MIN_TILES, POPUP_ARM_KEY, POPUP_TEST, popupArm, popupTestOn, type PopupArm, type PopupTile } from "@/lib/popup-arm";

/** The region in the path (/au/p/…), else the baseline "us" (the home, a guide). */
export function usePopupMarket(): string {
  const seg = (usePathname() ?? "").split("/")[1] ?? "";
  return parseRegion(seg) ?? "us";
}

function money(value: string, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(Number(value));
  } catch {
    return `${currency} ${value}`;
  }
}

/** The region's live eBay chase listings: the route's answer, validated by acceptResponse (age bound, eBay hosts, https). */
export async function loadPopupEbay(market: string): Promise<PopupTile[]> {
  try {
    const region = parseRegion(market) ?? "us";
    const r = await fetch(listingsUrl(region, "chase"), { headers: { Accept: "application/json" } });
    if (!r.ok) return [];
    const ok = acceptResponse(await r.json(), Date.now(), 2);
    if (!ok) return [];
    return ok.items
      .filter((it) => it.imageUrl)
      .slice(0, MAX_TILES)
      .map((it) => ({ key: it.id, href: it.href, image: it.imageUrl, name: it.title, price: money(it.price.value, it.price.currency), cents: Math.round(Number(it.price.value) * 100) }));
  } catch {
    return [];
  }
}

function send(name: string, props: Record<string, string>): void {
  try {
    track(name, props);
  } catch {
    /* analytics never gets in the way */
  }
}

export function popupShown(arm: string, _market: string): void {
  send("popup_ab", { k: `${arm}:shown` });
}

/** A click anywhere in the card, either arm. The TCGplayer arm's own links send their buy_click (OutboundLink); an eBay tile sends one here. */
export function popupClick(arm: string, a: HTMLAnchorElement | null, market: string): void {
  send("popup_ab", { k: `${arm}:click` });
  const href = a?.href ?? "";
  if (arm === "ebay" && a?.hasAttribute("data-retailer") && /ebay\./i.test(href)) {
    send("buy_click", { retailer: ebayRetailerForHref(href, parseRegion(market) ?? "us"), placement: "ebay-sale-popup" });
  }
}
