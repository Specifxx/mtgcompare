// Guide: which Marvel's Spider-Man product to buy (Search Recovery, 2026-11-30; owner: "useful guides to get our seo up"). The shared set guide
// (set-sealed-prices.tsx) with its "which" section: today's cheapest of each kind, what each is for, and the full table.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "spider-man-mtg-which-product-to-buy",
  code: "spm",
  short: "Spider-Man",
  tcgQuery: "Magic Spider-Man sealed",
  focus: ["Scene Box"],
  which: true,
  about: () => (
    <>
      <p>
        Magic: The Gathering – Marvel&rsquo;s Spider-Man is a Universes Beyond set, released on 26 September 2025. Stores list it as Play Boosters and Collector Boosters, a Bundle and a Gift Bundle, special bundles, Scene Boxes and Prerelease packs; the tables above show what each
        costs today, and the product pages list every store that sells it.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
