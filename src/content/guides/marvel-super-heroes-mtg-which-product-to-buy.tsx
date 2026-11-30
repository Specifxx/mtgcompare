// Guide: which Marvel Super Heroes product to buy (Search Recovery, 2026-11-30; owner: "useful guides to get our seo up"). The shared set guide
// (set-sealed-prices.tsx) with its "which" section: today's cheapest of each kind, what each is for, and the full table.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "marvel-super-heroes-mtg-which-product-to-buy",
  code: "msh",
  short: "Marvel Super Heroes",
  tcgQuery: "Magic Marvel Super Heroes sealed",
  focus: ["Commander Deck", "Scene Box"],
  which: true,
  about: () => (
    <>
      <p>
        Magic: The Gathering – Marvel Super Heroes is a Universes Beyond set, released on 26 June 2026. Stores list it as Play Boosters, Collector Boosters and Jumpstart Boosters, a Bundle and a Gift Bundle, Commander decks, Scene Boxes, a Starter Kit and Prerelease packs; the tables above show what each
        costs today, and the product pages list every store that sells it.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
