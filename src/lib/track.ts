import { track as vercelTrack } from "@vercel/analytics";
import { memberClick } from "./has-account";

// Custom click events to Vercel Web Analytics: ONLY "buy_click" (owner, 2026-10-25: "I just want to see the visitors, the page
// numbers, and the buy click events"). Every other name is dropped here, so a new call site can never add billed events by accident.
// share and share_visit (owner, 2026-11-02: word of mouth, counted in the growth report) joined it.
// 2026-11-14: the sign-up events of 2026-11-12 (alert_open, alert_created, weekly_signup) were written but never listed here, so
// they were dropped and the sign-up recheck would have read zero; and the quick view's A/B tests (lib/ab.ts: ab_seen and one event a
// visit per kind of click, 20 November to 3 December) count through their own eight names.
const SENT: ReadonlySet<string> = new Set([
  // Apple's badge, once the scanner app is live (2027-01-02, lib/app-store.ts).
  "app_store_click",
  "xp", // the test kit (lib/xp.ts, from 5 Dec): {k: "<test>:<arm>:<stage>"}, each stage once a visit
  "return_visit", // the retention programme's return beacon (lib/return-visit.ts, 2026-11-18): one per returning visitor a day
  "buy_click",
  "bubble", // pb1, the phone deals bubble (components/DealsBubble.tsx, 20 Dec 2026-2 Jan 2027): {k: shown|open|click|close|dismiss|empty, v}
  "welcome", // nv1, the new-visitor pop-up (components/WelcomeTcg.tsx, 2-16 Jan 2027): {k: shown|click|close|left, v: phone|desk}
  "looked", // the "last looked at" bar (components/LastLooked.tsx): {k: shown|open|close|click, v}
  "bx", // the boxes and cases programme holdout (lib/bx.ts, 22 Dec 2026-16 Jan 2027): {k: "<arm>:seen|sealed|buy|paid|case"}, once a visit each
  "ad_seen", // placement impressions (lib/ad-seen.ts, from 18 Dec): {k: placement, w: 5}, one page view in five, once per placement
  "buy_tier", // the sealed tier of a buy click (boxes and cases, 18 Dec): {k: case|box|bundle|other, placement}
  "cross_site_click", // the flagship sister-site chips on the home page (components/FlagshipSisters.tsx, 2026-12-17): {from, to}, read 31 Dec
  "mascot", // Penny's example taps (components/MascotGuide.tsx, 12-19 Dec 2026): {k: tap}; removed if under 2 per 100 home visitors
  "ebay_pop", // the eBay stand-out A/B (lib/ebay-pop.ts, 2026-11-19 to 3 Dec): one seen a visit, one first eBay click a visit
  "search_zero", // a search nothing matched (components/SearchBox.tsx, 22 Dec 2026): {q: its words, page}, once per query; read weekly by TCGEmpire lib/analytics/signals.ts
  "share",
  "share_visit",
  "share_unlock", // the share-for-a-deal test (2026-11-18)
  "pulse", // collector pulse answers (components/CollectorPulse.tsx, 2026-11-26): {k: buy|hold|skip}, one per answer
  "alert_open",
  "alert_created",
  "weekly_signup",
  "after_buy_alert", // retired 2026-12-07 (0 alerts from 189 shows); kept so old events still type-check
  "giveaway_watch", // one-tap watch picks after a giveaway entry (components/giveaway/GiveawayWatchPicks.tsx, weekly usage, 16 Dec 2026): {k: shown|set|error}
  "since_visit", // "Since you last looked" and "You were looking at these" on /account (components/account, 2026-12-28): {k: shown|click|watch|own|start|home_shown|home_click|error}
  "push_optin", // browser notifications (components/WebPushButton.tsx, 2026-12-22): {topic: restock|preorders}, one per press
  "push_optout",
  "restock_signup", // back in stock, free for everyone (components/premium/RestockAlert.tsx, 2026-11-18)
  "nudge_eligible",
  "nudge_shown",
  "nudge_click",
  "bar_test", // the phone buy bar test (lib/bar-test.ts, from 3 Dec): {k: "<arm>:seen|paid|store"}
  "qv_hero", // the quick view's cheapest-price box buttons (test k1, lib/xp.ts, 18-31 Dec 2026): {k: "<arm>:<main|tcg|ebay>"}, clicks only
  "pack_open", // the pack opener and Edit values on the box-worth page (components/box-worth, 2026-12-31): {k: open|share|edit}, clicks only
  "takeover", // the eBay takeover test (lib/ebay-takeover.ts, 11-25 Dec 2026): {k: shown|empty|close|click|next, …}, never sampled
  "popup_ab", // the pop-up advertiser test (lib/popup-ab.ts, 3-10 Dec): {k: "<arm>:shown|click"}
  "sell_calc", // the card page's "Selling this card?" prototype (components/SellCalculator.tsx, from 21 Dec 2026): {k: change|go}, clicks only
  "insights", // Market Insights (the /<region>/insights page, from 17 Dec 2026): {k: lock|row|screen}, clicks only; views are page views
  "hot_nudge", // the Hot 100 buy prompt A/B (lib/hot-nudge.ts, 2026-11-20): {k: "<arm>:seen|shown|buy"}
  ...["ab_seen", "ab_paid", "ab_tcg", "ab_ebay", "ab_amazon", "ab_store", "ab_mini_tcg", "ab_mini_ebay"],
]);

// Impressions are sampled 1 in 10 VISITORS (coordinator's Vercel cost check, 2026-11-24: per-view "seen"/"shown" events took Web
// Analytics from about $0.05 to $0.31 a day). A sampled visitor sends every impression with `w: 10`, so a read multiplies by `w`;
// an unsampled visitor sends none. Per visitor, not per event, so an A/B arm's seen and its clicks come from the same people and
// the arms stay comparable (both sampled alike). Clicks, sign-ups and buy clicks are never sampled.
export const IMPRESSION_SAMPLE = 10;
const IMPRESSION_EVENTS: ReadonlySet<string> = new Set(["ab_seen", "nudge_eligible", "nudge_shown"]);
export function isImpression(name: string, props?: Record<string, unknown>): boolean {
  if (IMPRESSION_EVENTS.has(name)) return true;
  const k = typeof props?.k === "string" ? props.k : "";
  return (name === "hot_nudge" || name === "ebay_pop" || name === "bar_test") && /:(seen|shown)$/.test(k);
}
let sampled: boolean | null = null;
function inSample(): boolean {
  if (sampled != null) return sampled;
  try {
    let v = window.localStorage.getItem("mtg-imp-sample");
    if (v !== "1" && v !== "0") {
      v = Math.random() < 1 / IMPRESSION_SAMPLE ? "1" : "0";
      window.localStorage.setItem("mtg-imp-sample", v);
    }
    sampled = v === "1";
  } catch {
    sampled = Math.random() < 1 / IMPRESSION_SAMPLE;
  }
  return sampled;
}

export function track(name: string, props?: Record<string, string | number | boolean | null>): void {
  if (!SENT.has(name)) return;
  try {
    if (isImpression(name, props)) {
      if (!inSample()) return;
      props = { ...props, w: IMPRESSION_SAMPLE };
    }
    vercelTrack(name, props);
    // Beside every buy click: signed in or not, never who (lib/has-account.ts, 2027-01-01). Here, so no way of buying is missed.
    if (name === "buy_click") vercelTrack(...memberClick(String(props?.placement ?? "")));
  } catch {
    /* analytics must never get in the way of the page */
  }
  try {
    if (hook && name !== "xp") hook(name, props);
  } catch {
    /* never in the way */
  }
}

// The test kit's goals (lib/xp.ts) are counted from the events the page already sends: XpRoot (components/Xp.tsx) sets this hook, so
// this file needs no import of the kit (which imports `track` from here).
type Hook = (name: string, props?: Record<string, string | number | boolean | null>) => void;
let hook: Hook | null = null;
export function setTrackHook(fn: Hook | null): void {
  hook = fn;
}
