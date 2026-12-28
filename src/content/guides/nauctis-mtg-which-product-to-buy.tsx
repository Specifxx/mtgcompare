// Guide: which Nauctis product to buy (MTG-2, 2026-11-10). The shared set guide (set-sealed-prices.tsx) with its "which" section, and
// what Wizards changed in the packs from this set on (src/content/nauctis.ts, 2026-12-25).
import type { RegionInfo } from "@/lib/regions";
import Link from "@/components/Link";
import { dayMonthYear, money } from "@/lib/format";
import { NAUCTIS_MSRP, NAUCTIS_TCG_PRICES, NAUCTIS_TCG_READ, WIZARDS_BOOSTERS_2027, WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { LiveBlock, productHref, Prose, StackTable } from "./kit";
import { setGuideBody, setGuideOutline, type SetGuideSpec } from "./set-sealed-prices";

/** "Has the price of a Nauctis box come down?" (2026-12-28): two dated TCGplayer prices beside today's cheapest store. US only: the records are US prices. */
function thenAndNow(r: RegionInfo, data: GuideData) {
  if (r.market !== "US") return [];
  const today = new Map((data.byType?.set ?? []).map((p) => [p.slug, p]));
  const usd = (c: number) => money(c, "US");
  const box = NAUCTIS_TCG_PRICES[0];
  const pct = Math.round((1 - box.readUsCents / box.firstUsCents) * 100);
  return [
    {
      id: "then-and-now",
      title: "Has the price of a Nauctis box come down?",
      live: true,
      body: (
        <>
          <Prose>
            <p>
              <strong>
                Yes: a Nauctis Play Booster box went from {usd(box.firstUsCents)} on {dayMonthYear(box.first)} to {usd(box.readUsCents)} on {dayMonthYear(NAUCTIS_TCG_READ)}
              </strong>
              , {pct}% less, by TCGplayer&rsquo;s market price (what recent buyers paid). Most of that came in the first eight days: it reached $116.27 on 26 November, rose to
              $143.17 on 4 December and was near $121 from 17 to 27 December. The Secret Lair Bundle went the other way.
            </p>
          </Prose>
          <LiveBlock r={r} checked={data.checked}>
            <StackTable
              caption="Nauctis pre-order prices in the US, first priced and now"
              head={["Product", "First TCGplayer price", `TCGplayer, ${dayMonthYear(NAUCTIS_TCG_READ)}`, "Cheapest store today"]}
              rows={NAUCTIS_TCG_PRICES.map((x) => {
                const p = today.get(x.slug);
                return {
                  key: x.slug,
                  th: <span className="font-semibold">{x.name}</span>,
                  cells: [
                    <span key="f">
                      {usd(x.firstUsCents)} <span className="text-xs text-faint">{dayMonthYear(x.first)}</span>
                    </span>,
                    <span key="r">{usd(x.readUsCents)}</span>,
                    p ? (
                      <Link key="s" href={productHref(r, p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                        {usd(p.lowestPriceCents!)}
                      </Link>
                    ) : (
                      <span key="s" className="text-faint">None open</span>
                    ),
                  ],
                };
              })}
            />
          </LiveBlock>
          <Prose>
            <p>These are records, not a forecast: nobody knows what a box will cost on release day, 5 February 2027.</p>
          </Prose>
        </>
      ),
    },
  ];
}

const SPEC: SetGuideSpec = {
  slug: "nauctis-mtg-which-product-to-buy",
  code: "nau",
  short: "Nauctis",
  tcgQuery: "Magic Nauctis Sunken Realm sealed",
  focus: ["Commander Deck", "Prerelease Pack"],
  which: true,
  premiumDecks: true,
  extra: thenAndNow,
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
