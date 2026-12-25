// Guide: which Nauctis product to buy (MTG-2, 2026-11-10). The shared set guide (set-sealed-prices.tsx) with its "which" section, and
// what Wizards changed in the packs from this set on (src/content/nauctis.ts, 2026-12-25).
import type { RegionInfo } from "@/lib/regions";
import { money } from "@/lib/format";
import { NAUCTIS_MSRP, WIZARDS_BOOSTERS_2027, WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

const SPEC: SetGuideSpec = {
  slug: "nauctis-mtg-which-product-to-buy",
  code: "nau",
  short: "Nauctis",
  tcgQuery: "Magic Nauctis Sunken Realm sealed",
  focus: ["Commander Deck", "Prerelease Pack"],
  which: true,
  premiumDecks: true,
  faqs: [
    {
      q: "Is a Nauctis Booster Box the same as a Play Booster Box?",
      a: "Yes. Wizards of the Coast calls Play Boosters “Booster Packs” from Nauctis on. Either name means the box of 30 packs, not the Collector Booster box of 12.",
    },
    {
      q: "What are the odds of a God Pack in Nauctis?",
      a: "About 1 in 1,000 Booster Packs and 1 in 300 Collector Boosters, per Wizards of the Coast. Most boxes will not have one.",
    },
  ],
  about: (r) => (
    <>
      <p>
        Nauctis: The Sunken Realm is a Standard Magic set. Stores list it as Play Boosters and Collector Boosters (by the pack, the box and the case), a
        Bundle, four Commander decks in a regular and a Premium Edition, Prerelease packs, a Draft Night box and Secret Lair bundles; the tables above show
        what each costs today.
      </p>
      <p>
        <strong>The packs changed with this set.</strong> Wizards now calls a Play Booster a Booster Pack, so a store&rsquo;s Nauctis &ldquo;Booster Box&rdquo; is the
        Play Booster box in our tables. A Booster Pack no longer guarantees a foil; any foil in one is a rare or mythic rare. About 1 Booster Pack in 1,000
        and 1 Collector Booster in 300 is a God Pack, filled with rares and mythic rares (<a href={WIZARDS_BOOSTERS_2027.url} rel="noopener">{WIZARDS_BOOSTERS_2027.label}</a>, 5
        October 2026).
      </p>
      <p>
        What each product holds{r.market === "US" ? <>, with Wizards&rsquo; US list price; stores set their own</> : null} (
        <a href={WIZARDS_COLLECTING_NAUCTIS.url} rel="noopener">{WIZARDS_COLLECTING_NAUCTIS.label}</a>, 13 November 2026):
      </p>
      <ul>
        {NAUCTIS_MSRP.map((x) => (
          <li key={x.name}>
            <strong>{x.name}:</strong> {x.holds}
            {r.market === "US" ? <> ({money(x.msrpUsCents, "US")})</> : null}.
          </li>
        ))}
      </ul>
    </>
  ),
};

export function outline(r: RegionInfo, data: GuideData) {
  return setGuideOutline(SPEC, r, data);
}
export const Body = setGuideBody(SPEC);
