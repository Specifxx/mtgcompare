// Guide, dated: what our own price history says Magic boxes did in December 2026. Every figure was worked out on 2 Jan 2027 from
// data/price-history (cheapest in-stock US shop, 2 Dec against 2 Jan, sets with three or more shops on both days) and is a record, so
// it is never refreshed. No forecast. 30 days of history is Premium: this gives the two ends, not the chart.
import Link from "next/link";
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Decisions, GuideBody, guideHref, Lede, NextLinks, Note, Prose, StackTable, typeHref, type BodyProps, type GuideOutline } from "./kit";
import { faqSection, SetLink } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("magic-sealed-prices-december-2026")!;

const PLAY: readonly [string, number, number][] = [
  ["Duskmourn: House of Horror", 16500, 22000],
  ["Final Fantasy", 24000, 30000],
  ["Bloomburrow", 19995, 24999],
  ["Edge of Eternities", 18000, 21000],
  ["Outlaws of Thunder Junction", 16499, 19000],
  ["The Hobbit", 11999, 12999],
  ["Foundations", 15999, 16999],
  ["Star Trek", 9999, 10499],
  ["Nauctis: The Sunken Realm", 10799, 10799],
  ["Teenage Mutant Ninja Turtles", 10499, 10499],
  ["Lorwyn Eclipsed", 10199, 9999],
  ["Avatar: The Last Airbender", 12495, 12199],
  ["Marvel: Darkhold Destiny", 12799, 12442],
  ["Aetherdrift", 10495, 9995],
];
const COLLECTOR: readonly [string, number, number][] = [
  ["Final Fantasy", 167499, 199999],
  ["Star Trek", 38799, 36999],
  ["The Hobbit", 59999, 56499],
];
const usd = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
const change = (a: number, b: number) => (a === b ? "0%" : `${b > a ? "+" : "−"}${Math.abs(Math.round((b / a - 1) * 100))}%`);
const rows = (xs: readonly [string, number, number][]) => xs.map(([th, a, b]) => ({ key: th, th, cells: [usd(a), usd(b), change(a, b)] }));

export function outline(r: RegionInfo, _data: GuideData): GuideOutline {
  return {
    intro: (
      <Lede>
        <strong>Play Booster boxes went up in December and Collector boxes went nowhere.</strong> We compared the cheapest US shop price on 2 December 2026 with 2 January 2027. Of 22 Play Booster boxes, 15
        cost more at the end, 4 cost less and 3 hadn’t moved. The middle one was 4.9% dearer.
      </Lede>
    ),
    sections: [
      {
        id: "play",
        title: "Play Booster boxes: the older sets moved most",
        live: true,
        body: (
          <>
            <StackTable
              caption="Cheapest in-stock US shop price for fourteen Play Booster boxes on 2 December 2026 and 2 January 2027"
              head={["Play Booster box", "2 December", "2 January", "Change"]}
              rows={rows(PLAY)}
            />
            <Prose>
              <p>
                The top five are all sets that have been out for more than a year. Duskmourn did the most, from $165 to $220. The five boxes at the bottom are newer, or not out yet, and shops still have
                plenty of them.
              </p>
              <p>
                TCGplayer agrees, which matters, because it is a different set of sellers. Its market price rose on 18 of the same 22 boxes, and the middle rise was 8.6%.
              </p>
            </Prose>
            <Note>
              The price here is the lowest one among the shops that had the box in stock that day. When the cheapest shop sells its last copy, the lowest price jumps to the next shop’s, and nobody has changed
              a price tag. Some of these rises are that.
            </Note>
          </>
        ),
      },
      {
        id: "collector",
        title: "Collector boxes: as many down as up",
        live: true,
        body: (
          <>
            <Prose>
              <p>
                Of 27 Collector Booster boxes, 12 finished lower, 8 higher and 7 the same. The middle one didn’t change at all. On TCGplayer, 30 of 53 fell, and the middle move was 0.6% down.
              </p>
            </Prose>
            <StackTable
              caption="Cheapest in-stock US shop price for three Collector Booster boxes on 2 December 2026 and 2 January 2027"
              head={["Collector box", "2 December", "2 January", "Change"]}
              rows={rows(COLLECTOR)}
            />
            <Prose>
              <p>
                Final Fantasy is the odd one out, up more than $300 in a month. Take it away and the newest Collector boxes were the better December buy for anyone who waited.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "abroad",
        title: "It was an American story",
        body: (
          <Prose>
            <p>
              We ran the same sum on shops in the UK and Australia. The middle Play Booster box moved by nothing in either: 16 boxes in the UK, 20 in Australia. Fewer shops there carry the older sets, so there
              is less to sell out.
            </p>
          </Prose>
        ),
      },
      {
        id: "what-to-do",
        title: "What it means if you’re buying in January",
        body: (
          <>
            <Decisions
              rows={[
                { when: "You want a box from 2024", then: <>Compare shops today. The gap between the cheapest and the next one is where December’s jumps came from.</> },
                { when: "You want the newest Play box", then: <>No hurry. Those sat still or slipped through the busiest month of the year.</> },
                { when: "You want a Collector box", then: <>Set an alert and wait for a shop to blink. More went down than up.</> },
              ]}
            />
            <Prose>
              <p>
                One month is one month. We aren’t going to tell you what February does, and a box that rose in December can come back down when a shop finds another case.
              </p>
              <p>
                If a price looks too good next to these, read <Link prefetch={false} href={guideHref(r, "how-to-avoid-resealed-magic-products")}>how to avoid resealed products</Link> first.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "how",
        title: "How we worked it out",
        body: (
          <Prose>
            <p>
              MTG Compare saves each shop’s price every day. We took every box that at least three US shops had in stock on both dates, and compared the cheapest price at each end, before postage. “The middle
              one” is the median: line the boxes up by how much they moved and take the one in the centre, so a single wild box can’t bend the answer. These figures are a record of December and won’t be
              updated. Today’s prices are on the product pages.
            </p>
          </Prose>
        ),
      },
      {
        id: "sets",
        title: "Today’s prices for these sets",
        body: (
          <Prose>
            <p>
              Every sealed product and every shop, as of now: <SetLink r={r} slug="duskmourn-house-of-horror">Duskmourn</SetLink>, <SetLink r={r} slug="final-fantasy">Final Fantasy</SetLink>,{" "}
              <SetLink r={r} slug="bloomburrow">Bloomburrow</SetLink>, <SetLink r={r} slug="edge-of-eternities">Edge of Eternities</SetLink>, <SetLink r={r} slug="the-hobbit">The Hobbit</SetLink> and{" "}
              <SetLink r={r} slug="star-trek">Star Trek</SetLink>.
            </p>
          </Prose>
        ),
      },
      faqSection([
        {
          q: "Did Magic booster boxes get more expensive in December 2026?",
          a: "Play Booster boxes did in the US: 15 of 22 were dearer on 2 January 2027 than on 2 December 2026, and the median rise was 4.9%. Collector Booster boxes were flat.",
        },
        { q: "Which Magic box rose the most?", a: "Among Play Booster boxes, Duskmourn: House of Horror. The cheapest US shop price went from $165 to $220, a third more." },
        { q: "Which ones got cheaper?", a: "Aetherdrift, Marvel: Darkhold Destiny, Avatar: The Last Airbender and Lorwyn Eclipsed Play Booster boxes, all by 5% or less." },
      ]),
      {
        id: "next",
        title: "Next",
        body: (
          <NextLinks
            links={[
              { href: (typeHref(r, "play-booster-box") ?? `/${r.region}/sealed`), label: "Play Booster boxes today", icon: "tag" },
              { href: (typeHref(r, "collector-booster-box") ?? `/${r.region}/sealed`), label: "Collector Booster boxes today", icon: "tag" },
              { href: guideHref(r, "what-a-complete-magic-set-costs"), label: "What a complete set costs", icon: "arrow-right" },
            ]}
          />
        ),
      },
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
