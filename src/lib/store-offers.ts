// Store offers (owner, 2026-12-25: Cardboard Hero's 20% off, "a really good thing for us to advertise on our site ... we need
// like a time period on it as well"). A partner store's own dated sale, shown only in the market that store sells in, in the slot
// the Boxing Day bar already holds (components/StoreOfferBar.tsx): it takes that line's place, so nothing is stacked on top.
//
// Every fact here is the store's own words from its email or its site: the percentage, the code, what is left out, the dates.
// `from` is inclusive and `to` exclusive, both with the store's own time zone offset, and the clock is read again in the browser,
// so a page the CDN kept drops the offer on time with no build. An offer with no known end is not entered.
// A label and a link only: never a price, a rank, "Best price", an alert or a feed (tests/store-offers.test.ts).
//
// Pure data, no imports. The same file on DexCompare and MTG Compare.

export interface StoreOffer {
  id: string;
  /** The market the shops sell in. */
  market: string;
  /** The chip, e.g. "20% off". */
  label: string;
  /** The bar's words, e.g. "20% off at both Cardboard Hero shops". */
  title: string;
  /** What is left out or needed, in the store's words. */
  terms?: string;
  /** Typed at checkout; absent when the sale needs none. */
  code?: string;
  from: string;
  to: string;
  /** The last day as people say it, e.g. "26 Dec". */
  ends: string;
  shops: { name: string; short: string; url: string }[];
}

export const STORE_OFFERS: StoreOffer[] = [];

/** The offer running in this market now, or null. */
export function activeStoreOffer(market: string, now: number, offers: readonly StoreOffer[] = STORE_OFFERS): StoreOffer | null {
  const m = market.toUpperCase();
  return offers.find((o) => o.market === m && now >= Date.parse(o.from) && now < Date.parse(o.to)) ?? null;
}
