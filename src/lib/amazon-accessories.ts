// "Protect your pulls": four card-care picks on Amazon under a sealed product's price table (owner, 2026-12-10: "find a way to
// increase our amazon clicks and conversion"). Why it pays: Amazon pays on everything in the basket for 24 hours after the
// click, and 274 of the 290 items our US visitors ordered in the 30 days to 9 Dec were not the product we linked. A buyer who
// is about to open a box needs sleeves and toploaders, so the picks are useful and closely tied to the page (Associates
// Participation Requirements).
//
// Rules (lib/amazon.ts, memory "amazon-associates-rules"; ported from DexCompare): each link is an exact product-name search on the region's own
// Amazon, never a category or a bare keyword; the region's hard-coded tag; ascsubtag mtg-<region>-amazon-accessory; rel
// sponsored nofollow noopener; an "Ad" label and the Associates statement beside them; NO price, rating or stock (we have no
// API price for these). Only where Amazon converts for us (US, UK, Canada: 30 days to 9 Dec Amazon AU had 2.7% conversion and
// Amazon DE 1%), never in an uninvited pop-up or the phone dock. The quick view carries the strip since 16 Dec (owner: "we need
// some more amazon links on ... quickviews"), placement amazon-accessory-quickview: the visitor opened it for that product, the
// case Bill accepted for the Amazon row on 2026-11-06 (Participation Requirements (o)). Pure: tests/amazon-accessories.test.ts.
import { amazonFor } from "./amazon";
import type { Region } from "./regions";

export interface AccessoryPick {
  /** Stable key, also the click's product ("accessory:<key>"). */
  key: string;
  /** What the visitor reads. */
  label: string;
  /** One short line on why. */
  note: string;
  /** The exact product name searched on Amazon. */
  query: string;
}

export const ACCESSORY_PICKS: readonly AccessoryPick[] = [
  { key: "penny-sleeves", label: "Penny sleeves", note: "100 soft sleeves, first layer for every hit", query: "Ultra PRO Penny Sleeves 100 Count" },
  { key: "toploaders", label: "Toploaders", note: "25 rigid 3x4 holders for the big pulls", query: "Ultra PRO Toploaders 3x4 Regular 25 Count" },
  { key: "matte-sleeves", label: "Matte deck sleeves", note: "Dragon Shield, 100 standard size", query: "Dragon Shield Matte Sleeves Standard Size 100" },
  { key: "zip-binder", label: "9-pocket zip binder", note: "Vault X, side-loading pages", query: "Vault X 9 Pocket Exo-Tec Zip Binder" },
  { key: "magnetic-holders", label: "Magnetic holders", note: "35pt one-touch cases for the chase card", query: "Ultra PRO ONE-TOUCH Magnetic Card Holder 35pt" },
  { key: "deck-box", label: "Deck box", note: "Ultimate Guard, holds 100 sleeved cards", query: "Ultimate Guard Boulder Deck Case 100+ Standard Size" },
];

/**
 * 2026-12-14 (owner: "we need more amazon clicks pls"): the card under the table got 0 clicks in its first three days (Vercel,
 * 11-13 Dec); it sits far down the page. From 16 Dec 02:00 UTC, after the takeover test ends, the picks move up to a compact strip between the buy box and
 * the price table (`amazon-accessory-top`), and the card under the table goes. Until 26 Dec it is worded as stocking stuffers
 * (Christmas shopping), then "Protect your pulls". Ported from DexCompare.
 */
export const ACCESSORY_TOP_FROM = Date.UTC(2026, 11, 16, 2);
export const ACCESSORY_XMAS_UNTIL = Date.UTC(2026, 11, 26, 13);
export const accessoryTopLive = (now: number = Date.now()): boolean => now >= ACCESSORY_TOP_FROM;
export const accessoryXmas = (now: number = Date.now()): boolean => now < ACCESSORY_XMAS_UNTIL;

/** Regions shown the picks: Amazon converts for us there (US, UK, Canada). */
export const ACCESSORY_REGIONS: ReadonlySet<Region> = new Set<Region>(["us", "uk", "ca"]);
export const accessoryEligible = (region: Region | null | undefined): boolean => !!region && ACCESSORY_REGIONS.has(region) && amazonFor(region) != null;
// SWITCHED OFF (owner, 2026-12-21: "get rid of" what performs badly, it "repels people"): the card-care picks drew ~0
// recorded clicks in the 6-20 Dec read (/ops/non-row-ads-2026-12-20). Set true to restore; nothing else was removed.
export const AMAZON_PICKS_ON: boolean = false;
export const showsAccessories = (region: Region | null | undefined): boolean => AMAZON_PICKS_ON && accessoryEligible(region);

export type AccessoryPlacement = "amazon-accessory" | "amazon-accessory-top" | "amazon-accessory-quickview";

/** The tagged exact-name search for a pick on the region's Amazon, or null where the picks are not shown. */
export function accessoryUrl(region: Region, pick: AccessoryPick, placement: AccessoryPlacement = "amazon-accessory"): string | null {
  const a = amazonFor(region);
  if (!a || !showsAccessories(region)) return null;
  const u = new URL(`https://${a.host}/s`);
  u.searchParams.set("k", pick.query);
  u.searchParams.set("tag", a.tag);
  u.searchParams.set("ascsubtag", `mtg-${region}-${placement}`);
  return u.toString();
}
