// What the plan page, the Premium menu and the Gold tools say on THIS site (lib/plans.ts holds what every site shares).
// Only what really ships is listed.
import type { CompareGroup, PlanFeature } from "./plans";
import { X_DEFAULT_REGION } from "./regions";

/** A path that starts with /:r/ lives in every region. */
const inRegion = (href: string, region?: string) => href.replace(/^\/:r(?=\/|$)/, `/${region ?? X_DEFAULT_REGION}`);

export const PLAN_SITE = {
  key: "mtg",
  name: "MTG Compare",
  headline: "Know when to buy, and when to wait",
  subline: "Daily price tools, alerts and collection tracking for sealed Magic, built from the real prices of independent stores.",
  independence: "We don't sell Magic cards. Comparing prices stays free for everyone.",
  plansHref: "/premium",
  toolHref: (id: string, region?: string) => inRegion(`/:r/premium/${id}`, region),
  dataUrl: (market: string) => `/api/gold/${market}`,
  /** Where a link goes for the region shown. */
  itemHref: inRegion,
  kinds: ["sealed"] as const,
  silver: [
    { name: "Price Alerts", line: "200 boxes watched, an email when one drops", icon: "bell", href: "/watches" },
    { name: "Best Basket", line: "The cheapest mix of stores for a whole list", icon: "basket", href: "/:r/best-basket" },
    { name: "Under-Market Filter", line: "Only what is 10% or 20% below the middle price", icon: "tag", href: "/:r/deals" },
    { name: "Collection Value", line: "What your cards and boxes are worth, for a year", icon: "chart", href: "/collection" },
    { name: "Release Watch", line: "A watchlist for every new set's launch week", icon: "pulse", href: "/:r/releases" },
    { name: "Market Insights", line: "Where prices may go next, back-tested", icon: "search", href: "/:r/insights" },
  ] satisfies PlanFeature[] as PlanFeature[],
  bullets: {
    bronze: ["Compare prices at every store", "Your collection, valued today", "25 price alerts", "Top rows of every Premium tool"],
    silver: ["200 price alerts, one tap each", "Best Basket: the store plan for your list", "Market Insights, under-market filters, saved views", "A year of collection value, with export", "No pop-up ads"],
    gold: ["Everything in Silver", "Movers Board and Momentum Score", "Vanishing Stock and Price Gaps", "Floor Finder, Steady Climbers, Budget Risers", "Set Heat and Store Match-up", "CSV download of every list"],
    diamond: ["Everything in Gold", "Your prices ranked against every rival", "Stock Gaps: what you should be selling", "Refreshed after every price import", "Verified mark on your store"],
  },
  compare: [
    {
      title: "Prices and alerts",
      rows: [
        { name: "Compare prices at every store", cells: [true, true, true, true] },
        { name: "Deals and price moves", cells: [true, true, true, true] },
        { name: "Price alerts", cells: ["25", "200", "200", "200"] },
        { name: "Back-in-stock emails", cells: [true, "One tap", "One tap", "One tap"] },
        { name: "Watch list", cells: [false, true, true, true] },
        { name: "No pop-up ads", cells: [false, true, true, true] },
      ],
    },
    {
      title: "Buying and collecting",
      rows: [
        { name: "Best Basket store plan", cells: ["Total only", true, true, true] },
        { name: "Market Insights", cells: ["Top 3", true, true, true] },
        { name: "Advanced filters", cells: [false, true, true, true] },
        { name: "Saved views", cells: [false, true, true, true] },
        { name: "Release week watchlists", cells: [false, true, true, true] },
        { name: "Collection value history", cells: ["Last look", "A year", "A year", "A year"] },
        { name: "Collection spreadsheet", cells: [false, true, true, true] },
      ],
    },
  ] as CompareGroup[],
};
