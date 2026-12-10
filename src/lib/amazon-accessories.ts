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
// Amazon DE 1%), never in a pop-up, the quick view, a strip or the phone dock. Pure: tests/amazon-accessories.test.ts.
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
];

/** Regions shown the picks: Amazon converts for us there (US, UK, Canada). */
export const ACCESSORY_REGIONS: ReadonlySet<Region> = new Set<Region>(["us", "uk", "ca"]);
export const showsAccessories = (region: Region | null | undefined): boolean => !!region && ACCESSORY_REGIONS.has(region) && amazonFor(region) != null;

/** The tagged exact-name search for a pick on the region's Amazon, or null where the picks are not shown. */
export function accessoryUrl(region: Region, pick: AccessoryPick): string | null {
  const a = amazonFor(region);
  if (!a || !showsAccessories(region)) return null;
  const u = new URL(`https://${a.host}/s`);
  u.searchParams.set("k", pick.query);
  u.searchParams.set("tag", a.tag);
  u.searchParams.set("ascsubtag", `mtg-${region}-amazon-accessory`);
  return u.toString();
}
