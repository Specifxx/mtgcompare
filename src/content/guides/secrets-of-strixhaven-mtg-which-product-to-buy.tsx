// Guide: which Secrets of Strixhaven product to buy (Search Recovery weekly guide batch, 2026-12-02; owner: "useful guides to get our seo up").
// The shared set guide (set-sealed-prices.tsx) with its "which" section: today's cheapest of each kind, what each is for, and the full table.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "secrets-of-strixhaven-mtg-which-product-to-buy",
  code: "sos",
  short: "Strixhaven",
  tcgQuery: "Magic Secrets of Strixhaven sealed",
  focus: ["Commander Deck"],
  which: true,
  about: () => (
    <>
      <p>
        Secrets of Strixhaven is a Magic: The Gathering Standard set. Stores list it as Play Boosters and Collector Boosters, Bundles, Commander decks and
        Prerelease packs, among others; the tables above show what each costs today, and the product pages list every store that sells it.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
