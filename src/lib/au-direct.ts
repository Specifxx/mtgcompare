// "TCGplayer is back in Australia" test on card pages (owner, 2026-12-08: "should we test some of these", Impact's AUS
// re-enablement assets). Since Oct 2026 TCGplayer ships Magic, Pokémon and Yu-Gi-Oh! singles to Australia through TCGplayer
// Direct at US$15.99 flat (tcgplayer.com/lp/australia, read 8 Dec). Australian visitors on a card page are split 50/50: arm
// "note" adds that one line under the TCGplayer row, arm "control" shows the row as it is. Each arm's link carries its own
// Impact shared id, so Impact's "Performance by Sub ID and Shared ID" report gives clicks, orders and earnings per arm. No new
// row, no pop-up, no banner. Pure helpers here; the island is components/AuDirectRow.tsx.
import { isRegion, regionFromTimeZone, type Region } from "./regions";

export type AuDirectArm = "note" | "control";
export const AU_DIRECT_KEY = "mtg-ab-audirect";
export const AU_DIRECT_NOTE = "Ships to Australia: TCGplayer Direct, US$15.99 flat";
export const AU_DIRECT_SHAREDID: Record<AuDirectArm, string> = { note: "mtg-au-card-tcgplayer-direct", control: "mtg-au-card-tcgplayer-ctl" };

/** The visitor's region as the site already decides it: their saved pick, else the time zone. */
export function visitorRegion(saved: string | null, tz: string | undefined): Region | null {
  return isRegion(saved) ? saved : regionFromTimeZone(tz);
}

/** A stored arm, or a fresh 50/50 draw. */
export function auDirectArm(stored: string | null, rnd: number): AuDirectArm {
  if (stored === "note" || stored === "control") return stored;
  return rnd < 0.5 ? "note" : "control";
}

/** The Impact link with the arm's shared id in place of the page's own. Anything not an Impact link comes back as it is. */
export function withSharedId(href: string, sharedId: string): string {
  try {
    const u = new URL(href);
    if (!u.searchParams.has("sharedid")) return href;
    u.searchParams.set("sharedid", sharedId);
    return u.toString();
  } catch {
    return href;
  }
}
