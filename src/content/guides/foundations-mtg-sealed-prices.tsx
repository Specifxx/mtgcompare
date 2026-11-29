// Guide: Foundations (fdn) sealed prices (Search Recovery, 2026-11-29). The shared set guide (set-sealed-prices.tsx). Its searches
// are "mtg foundations price list" and "magic the gathering foundations set price list" (68 impressions a quarter, page two, no page of
// our own for them): this answers them with every Foundations product stores list today. Foundations Jumpstart (j25) is its own
// release, named but not mixed in.
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "foundations-mtg-sealed-prices",
  code: "fdn",
  short: "Foundations",
  tcgQuery: "Magic Foundations sealed",
  focus: ["Starter Kit", "Bundle"],
  about: () => (
    <>
      <p>
        Magic: The Gathering Foundations came out in English on 15 November 2024, a Standard set sold as Play Boosters and Collector Boosters, with a Bundle and the
        other kinds the table above lists. It is the set Wizards of the Coast built for new players, so it is also the set with the most ready-to-play products
        around it, which is why stores still list so many of them two years on.
      </p>
      <p>
        Foundations Jumpstart came out the same day, sold in Jumpstart Boosters, and stores title its products much like Foundations’ own, so the table above can list
        a Jumpstart Booster box or pack beside the Play Boosters. A Jumpstart Booster is a ready-to-shuffle half deck, not a Play Booster: check the product name before
        you compare two prices.
      </p>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
