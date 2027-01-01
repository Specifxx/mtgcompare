// Guide (US only): Magic MSRP. The US list prices Wizards of the Coast set for Nauctis (src/content/nauctis.ts) and Star Trek (src/content/star-trek.ts, each with its source),
// and the cheapest open listing of each product at US stores and TCGplayer today.
import { Fragment } from "react";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import { MSRP_BY_SET, RRP_NOTE } from "@/lib/rrp";
import type { TypeKey } from "@/lib/sealed-title";
import { SETS } from "@/lib/sets";
import { longDate, STAR_TREK_CHECKED, STAR_TREK_PRODUCTS, starTrekLine, WIZARDS_COLLECTING_STAR_TREK } from "../star-trek";
import { NAUCTIS_CHECKED, NAUCTIS_MSRP, WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { faqSection } from "./kit-more";
import { GuideBody, guideHref, Lede, LiveBlock, OnDay, Prose, StackTable, whereText, whereToBuy, type BodyProps, type GuideOutline } from "./kit";

const GUIDE = GUIDE_BY_SLUG.get("magic-msrp")!;

export const MSRP_NOTE = `MSRP is Wizards of the Coast's US list price, from ${WIZARDS_COLLECTING_STAR_TREK.label} (read ${longDate(STAR_TREK_CHECKED)}); stores set their own.`;

const LINES: readonly [TypeKey, string][] = [
  ["play-booster", "Play Booster"],
  ["collector-booster", "Collector Booster"],
  ["bundle", "Bundle"],
  ["commander-deck", "Commander deck"],
];
/** Every set Wizards has priced (lib/rrp.ts), newest first. */
const PRICED_SETS = SETS.filter((s) => MSRP_BY_SET[s.code]?.["play-booster"] != null);

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const priced = STAR_TREK_PRODUCTS.filter((p) => p.msrpUsCents != null);
  const cheapest = (name: string) => (data.rows.named ?? []).find((p) => starTrekLine(p.name)?.name === name) ?? null;
  // The opening's three: what most readers mean by "the MSRP", where a US listing gives today's price to set beside it.
  const told = ["Play Booster", "Collector Booster", "Bundle"].flatMap((name) => {
    const x = priced.find((p) => p.name === name);
    const p = x && cheapest(name);
    return x && p ? [{ name, msrp: x.msrpUsCents!, now: p.lowestPriceCents! }] : [];
  });
  return {
    intro: (
      <Lede>
        {told.length ? (
          <>
            US list prices (MSRP) for the Star Trek set:{" "}
            {told.map((x, i) => (
              <Fragment key={x.name}>
                {i ? ", " : ""}
                {x.name} <strong>{money(x.msrp, "US")}</strong>
              </Fragment>
            ))}
            . Cheapest listings
            <OnDay iso={data.checked} />: {told.map((x) => money(x.now, "US")).join(", ")}.{" "}
          </>
        ) : null}
        For Nauctis, out 5 February 2027: {NAUCTIS_MSRP[0].name} {money(NAUCTIS_MSRP[0].msrpUsCents, "US")}, {NAUCTIS_MSRP[1].name}{" "}
        {money(NAUCTIS_MSRP[1].msrpUsCents, "US")}. Wizards of the Coast sets the list price of each product of a set; each store sets its own price.
      </Lede>
    ),
    sections: [
      {
        id: "nauctis",
        title: "Nauctis: The Sunken Realm MSRP",
        body: (
          <>
            <StackTable
              caption="Nauctis: The Sunken Realm US MSRP by product"
              head={["Product", "MSRP", "What it holds"]}
              rows={NAUCTIS_MSRP.map((x) => ({
                key: x.name,
                th: <span className="font-semibold text-ink">{x.name}</span>,
                cells: [money(x.msrpUsCents, "US"), <span key="h" className="text-muted">{x.holds}</span>],
              }))}
            />
            <p className="mt-3 text-xs leading-5 text-muted">
              Wizards calls a Play Booster a Booster Pack from this set on. From{" "}
              <a href={WIZARDS_COLLECTING_NAUCTIS.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                {WIZARDS_COLLECTING_NAUCTIS.label}
              </a>{" "}
              (read {longDate(NAUCTIS_CHECKED)}).{" "}
              <a href={`/${r.region}/sets/nauctis-the-sunken-realm`} className="font-medium text-brand underline underline-offset-2">
                What US stores charge for Nauctis
              </a>
              .
            </p>
          </>
        ),
      },
      {
        id: "star-trek",
        title: "Star Trek: MSRP and today’s price",
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <StackTable
                caption="Star Trek US MSRP, and the cheapest US listing today"
                head={["Product", "MSRP", "Today", "Open at"]}
                rows={priced.map((x) => {
                  const p = cheapest(x.name);
                  return {
                    key: x.name,
                    th: <span className="font-semibold text-ink">{x.name}</span>,
                    cells: [`${money(x.msrpUsCents, "US")} a ${x.each}`, p ? money(p.lowestPriceCents, "US") : "—", p ? whereText(p) : "—"],
                  };
                })}
              />
            </LiveBlock>
            <p className="mt-3 text-xs leading-5 text-muted">{MSRP_NOTE} Wizards sets no MSRP for a box or case of boosters, or for the Prerelease Pack.</p>
          </>
        ),
      },
      {
        id: "every-set",
        title: "MSRP of every set since Foundations",
        body: (
          <>
            <StackTable
              caption="US MSRP by set: one Play Booster, one Collector Booster, the Bundle and a Commander deck"
              head={["Set", ...LINES.map(([, label]) => label)]}
              rows={PRICED_SETS.map((s) => ({
                key: s.code,
                th: (
                  <a href={`/${r.region}/sets/${s.slug}`} className="font-semibold text-ink underline decoration-line underline-offset-2">
                    {s.name}
                  </a>
                ),
                cells: LINES.map(([key]) => (MSRP_BY_SET[s.code]?.[key] != null ? money(MSRP_BY_SET[s.code]![key]!, "US") : "—")),
              }))}
            />
            <p className="mt-3 text-xs leading-5 text-muted">
              {RRP_NOTE} From Wizards’ own “Collecting” article for each set, and{" "}
              <a href="https://magic.wizards.com/en/news/announcements/magic-returns-to-listing-msrp-with-foundations" rel="noopener" className="font-medium text-brand underline underline-offset-2">
                its announcement that MSRPs were back
              </a>
              . A dash means Wizards gave no price, or its decks in that set have different ones.
            </p>
            <Prose>
              <p>
                Sets before Foundations (November 2024) have no MSRP here: Wizards had stopped publishing them. For those, compare stores against each other: see{" "}
                <a href={guideHref(r, "cheapest-way-to-buy-magic-packs")}>the cheapest way to buy packs</a> and <a href={`/${r.region}/deals`}>today’s deals</a>.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "why-different",
        title: "Why prices differ from MSRP",
        body: (
          <Prose>
            <p>
              MSRP is a suggestion: each store prices its own stock. A box of boosters has no MSRP of its own, so a store’s box price is not compared with a pack’s MSRP here.
            </p>
          </Prose>
        ),
      },
      faqSection([
        { q: "What is the MSRP of a Nauctis Booster Pack?", a: `${money(NAUCTIS_MSRP[0].msrpUsCents, "US")}, the US list price Wizards of the Coast set (${WIZARDS_COLLECTING_NAUCTIS.label}). A Collector Booster is ${money(NAUCTIS_MSRP[1].msrpUsCents, "US")}.` },
        { q: "What is the MSRP of a Star Trek Play Booster?", a: (() => { const x = STAR_TREK_PRODUCTS.find((p) => p.name === "Play Booster" && p.msrpUsCents != null); return x ? `${money(x.msrpUsCents, "US")}, the US list price Wizards of the Coast set (${WIZARDS_COLLECTING_STAR_TREK.label}).` : "Wizards has not published one we can confirm."; })() },
        { q: "Do stores have to sell at MSRP?", a: "No. MSRP is a suggested list price; each store sets its own." },
        { q: "Why is there no MSRP for a booster box?", a: "Wizards lists MSRPs per pack and per product, not for a box of packs, so MTG Compare never works one out from a pack's MSRP." },
      ]),
      whereToBuy(r, { tcg: { query: "Magic Star Trek", label: "Star Trek product" } }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
