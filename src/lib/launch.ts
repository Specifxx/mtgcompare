// Launch fortnight (owner, 2026-12-21): a new set's launch alert and launch board.
//
// - The alert is a watch on RiftCompare's shared alert service for the feed item launchAlertId(code). lib/alert-feed.ts publishes
//   that item ONLY after the street date and for LAUNCH_WINDOW_DAYS: the cheapest in-stock store price of the set's Play Booster
//   Box in each region. So a pre-order never fires it. Where Wizards published a US MSRP for the box (lib/rrp.ts) the US alert is
//   a price alert at that MSRP ("in stock at or under MSRP"); everywhere else it is a back-in-stock watch ("the first box in stock
//   after release") and the form says no MSRP is published. Never an invented MSRP.
// - The board is the pre-order page's released state for the same window: its price list (components/SetPriceList.tsx) with what is in
//   stock now, from the last price run.
import { SET_BY_CODE, type MtgSet } from "./sets";

export const LAUNCH_WINDOW_DAYS = 45;
export const LAUNCH_BOX_LABEL = "Play Booster Box";

export const launchAlertId = (setCode: string) => `launch:${setCode}`;

/** Released, and within LAUNCH_WINDOW_DAYS of the street date. Pure. */
export function inLaunchWindow(set: Pick<MtgSet, "releaseDate">, now: Date = new Date()): boolean {
  const release = Date.parse(`${set.releaseDate}T00:00:00Z`);
  if (!Number.isFinite(release)) return false;
  const t = now.getTime();
  return t >= release && t < release + LAUNCH_WINDOW_DAYS * 86_400_000;
}

/** The launch alert can be signed up for: before the street date, or inside the launch window. Pure. */
export function launchSignupOpen(setCode: string, now: Date = new Date()): boolean {
  const s = SET_BY_CODE.get(setCode);
  if (!s) return false;
  return s.releaseDate > now.toISOString().slice(0, 10) || inLaunchWindow(s, now);
}

/** What the alert waits for is already so: a store here has the product, at or under its MSRP where one is published. Pure. */
export function launchAlertMet(cheapestStoreCents: number | null | undefined, msrpCents: number | null): boolean {
  return cheapestStoreCents != null && (msrpCents == null || cheapestStoreCents <= msrpCents);
}
