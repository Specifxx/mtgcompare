import { GIVEAWAY_DISCORD, closesShort, currentGiveaway, roundState } from "./giveaway";

// The one per-site file of the account pages and sign-in slides (src/components/account/*, owner 2026-11-22: "nice profile pages and
// sign in slides to encourage signing in"). Everything else in those components is the same on every card site that has accounts.
export const ACCOUNT_SITE = {
  /** RiftCompare's sister key: the account's signupSource is "sister:<key>:<surface>". */
  key: "mtg",
  name: "MTG Compare",
  /** What a collection here holds, and what an alert can be set on. */
  things: "booster boxes, bundles and Commander decks",
  /** Pages the corner slide never covers (account pages, and pages that are themselves a sign-in pitch). */
  quietPaths: [/^\/account/, /^\/premium/, /^\/watches/, /^\/collection/, /^\/giveaway/],
  /** Product pages: a phone there has the sticky buy bar, so the corner slide shows on them from 1024px only. */
  productPath: /\/p\//,
  /** Where "Set your first price alert" sends a new member to find a product. */
  browse: "/" as string | null,
  discord: GIVEAWAY_DISCORD as string | null,
  giveaway: {
    // The round on now (lib/giveaway.ts rolls to the next the moment one closes), so these are read when asked, not frozen at import.
    get title() {
      return currentGiveaway().title;
    },
    get image() {
      return currentGiveaway().imageUrl;
    },
    get closesShort() {
      return `closes ${closesShort()}`;
    },
    open: () => roundState(currentGiveaway()) === "open",
  } as { title: string; image: string; closesShort: string; open: () => boolean } | null,
};
