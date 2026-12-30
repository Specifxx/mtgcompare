// PREMIUM-ONLY ADVANCED FILTERS (owner, 2026-12-03: make the user-suggested advanced filters Premium so people have a reason to buy).
// The rule: a free visitor SEES each control, padlocked, and pressing it says what Premium adds and links to /premium; it is never
// hidden. The cheapest price, the price list itself and every basic filter and sort (price, newest, stock, set, year, band) stay free.
// Only narrowing and ranking by "how far under market" (the deal-finding filter) and saved views are Premium's.
//
// Measuring which lock sells Premium: a press is `premium_locked_click {feature}`; /premium (and the sign-in it may need) carries the
// feature in `premium_view`, `premium_trial_click` and `premium_checkout_open`, so the funnel reads per feature. The feature is
// remembered for the tab (sessionStorage) and, for a visitor who must sign in first, rides the sign-in's `src` (RiftCompare stamps the
// new account "sister:<site>:<feature>"). Feature names match /^[a-z][a-z_]{1,19}$/ for that reason.
import { trackPremium } from "./premium-member";

export const LOCKED_FEATURES = {
  under_market: "Under-market filters",
  saved_views: "Saved views",
  best_basket: "Best Basket",
  release_watch: "Release week watchlists",
  price_history: "Full price history",
  market_insights: "Market Insights",
} as const;
export type LockedFeature = keyof typeof LOCKED_FEATURES;

const FROM_KEY = "premium_from_v1";

/** The feature whose lock sent this tab to Premium, if any (read by /premium's events). */
export function lockedFrom(): LockedFeature | undefined {
  try {
    const v = sessionStorage.getItem(FROM_KEY) ?? "";
    return v in LOCKED_FEATURES ? (v as LockedFeature) : undefined;
  } catch {
    return undefined;
  }
}

/** A free visitor pressed a padlocked control. */
export function pressLocked(feature: LockedFeature, signedIn: boolean): void {
  try {
    sessionStorage.setItem(FROM_KEY, feature);
  } catch {
    /* private window: the click is still counted */
  }
  trackPremium("premium_locked_click", { feature, signed_in: signedIn });
}

/** Where the upgrade prompt sends them: /premium, or /account first with the feature as the sign-in source. */
export function upgradeHref(feature: LockedFeature, signedIn: boolean): string {
  return signedIn ? `/premium?from=${feature}` : `/account?src=${feature}&next=${encodeURIComponent(`/premium?from=${feature}`)}`;
}

/** Saved views: a member's filter hashes, kept in this browser. */
export const SAVED_VIEWS_KEY = "saved_views_v1";
export const SAVED_VIEWS_MAX = 8;
export interface SavedView { name: string; hash: string }
export function readViews(page: string): SavedView[] {
  try {
    const all = JSON.parse(localStorage.getItem(SAVED_VIEWS_KEY) || "{}") as Record<string, SavedView[]>;
    return (all[page] ?? []).filter((v) => typeof v?.name === "string" && typeof v?.hash === "string").slice(0, SAVED_VIEWS_MAX);
  } catch {
    return [];
  }
}
export function writeViews(page: string, views: SavedView[]): void {
  try {
    const all = JSON.parse(localStorage.getItem(SAVED_VIEWS_KEY) || "{}") as Record<string, SavedView[]>;
    all[page] = views.slice(0, SAVED_VIEWS_MAX);
    localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(all));
  } catch {
    /* private window: the view is just not kept */
  }
}
