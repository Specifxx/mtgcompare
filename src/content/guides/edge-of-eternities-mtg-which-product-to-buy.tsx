// Guide: which Edge of Eternities product to buy (trend guide batch, 2026-12-07: its Play Booster box and World Shaper deck are among
// this week's most-clicked products, data/demand.json, and the set had no guide). The shared set guide with its "which" section.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "edge-of-eternities-mtg-which-product-to-buy",
  code: "eoe",
  short: "Edge of Eternities",
  tcgQuery: "Magic Edge of Eternities sealed",
  focus: ["Commander Deck"],
  which: true,
  about: () => (
    <>
      <p>
        Edge of Eternities is a Standard set from 2025, Magic&rsquo;s space-opera set. Stores list it as Play Boosters and Collector Boosters, a Bundle, two Commander
        decks (World Shaper and Counter Intelligence) and Prerelease packs; the tables above show what each costs today and how many stores still have it.
      </p>
      <p>
        It is more than a year old, so stock is no longer even: some products are at many stores and others at one or two. Where a product is at a single store,
        its price is that store&rsquo;s alone, not a market price.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
