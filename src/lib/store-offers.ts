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
  /** `banner`: the store's own sale picture (public/store-offers/), shown on its store page only; `alt` says what is printed on it. */
  shops: { name: string; short: string; url: string; banner?: { src: string; alt: string } }[];
}

export const STORE_OFFERS: StoreOffer[] = [
  {
    // Its email of 25 Dec 2026 ("Auto discount on checkout on everything on the website") and its two banners: 25 and 26 December,
    // online at both shops, singles, sealed and accessories, "Excludes items already on sale". No clock time is given, so it runs
    // from midnight in Oshawa to the first of the two shops' midnights (Fredericton, an hour ahead).
    id: "cardboard-hero-2026-12",
    market: "CA",
    label: "20% off",
    title: "Cardboard Hero's Christmas and Boxing Day sale",
    terms: "Taken off at checkout, no code needed. Items already on sale are excluded.",
    from: "2026-12-25T00:00:00-05:00",
    to: "2026-12-27T00:00:00-04:00",
    ends: "26 December",
    shops: [
      {
        name: "Cardboard Hero",
        short: "Oshawa shop",
        url: "https://cardboardhero.com/",
        banner: {
          src: "/store-offers/cardboard-hero-oshawa-2026-12.webp",
          alt: "Cardboard Hero Oshawa Christmas and Boxing Day sale: 20% off singles, sealed and accessories online on 25 and 26 December. Excludes items already on sale.",
        },
      },
      {
        name: "Cardboard Hero Fredericton",
        short: "Fredericton shop",
        url: "https://www.cardboardherofredericton.com/",
        banner: {
          src: "/store-offers/cardboard-hero-fredericton-2026-12.webp",
          alt: "Cardboard Hero Fredericton Christmas and Boxing Day sale: 20% off singles, sealed and accessories, online only, on 25 and 26 December. Excludes items already on sale.",
        },
      },
    ],
  },
];

/** The offer running in this market now, or null. */
export function activeStoreOffer(market: string, now: number, offers: readonly StoreOffer[] = STORE_OFFERS): StoreOffer | null {
  const m = market.toUpperCase();
  return offers.find((o) => o.market === m && now >= Date.parse(o.from) && now < Date.parse(o.to)) ?? null;
}
