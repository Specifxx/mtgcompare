// Guide: Guilds of Ravnica (grn) sealed prices (trend guide batch, 2026-12-07: its Draft Booster box is in this week's ten most-clicked
// products, data/demand.json, beside Ravnica Allegiance and War of the Spark boxes). The shared set guide, facts certain about the set only.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "guilds-of-ravnica-mtg-sealed-prices",
  code: "grn",
  short: "Guilds of Ravnica",
  tcgQuery: "Magic Guilds of Ravnica booster box",
  focus: ["Draft Booster Box", "Bundle"],
  about: () => (
    <>
      <p>
        Guilds of Ravnica came out in October 2018, the first of three sets on Ravnica that year and the next: Ravnica Allegiance and War of the Spark followed.
        It is from before Play Boosters and Set Boosters existed, so its booster box is a Draft Booster box. The set is long out of print: every box a store lists
        today is old stock, and the price is what that store asks for it, not a list price.
      </p>
      <p>
        That changes how to compare. Few stores have it, prices sit far apart, and a listing can be a store&rsquo;s last box. Check how many stores have the product
        on its page, and check the box is factory sealed before you pay an out-of-print price for it.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
