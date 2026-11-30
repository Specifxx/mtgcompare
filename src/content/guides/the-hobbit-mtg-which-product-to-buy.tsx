// Guide: which The Hobbit product to buy (Search Recovery, 2026-11-30; owner: "useful guides to get our seo up"). The shared set guide
// (set-sealed-prices.tsx) with its "which" section: today's cheapest of each kind, what each is for, and the full table.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "the-hobbit-mtg-which-product-to-buy",
  code: "hob",
  short: "The Hobbit",
  tcgQuery: "Magic The Hobbit sealed",
  focus: ["Scene Box"],
  which: true,
  about: () => (
    <>
      <p>
        Magic: The Gathering – The Hobbit is a Universes Beyond set, released on 14 August 2026. Stores list it as Play Boosters and Collector Boosters, a Bundle and a Gift Bundle, Scene Boxes, Draft Night boxes and Prerelease packs; the tables above show what each
        costs today, and the product pages list every store that sells it.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
