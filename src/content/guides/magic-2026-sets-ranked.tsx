// Guide: the seven Magic sets of 2026, dearest box to cheapest, with what moved since Halloween and the dates of 2027 (owner, 2026-12-29:
// "2026 in review, what to look for in 2027 ... have some scroll animations on the actual blog posts"). US only: the frozen comparison is
// US shops' prices, and one page is better than seven copies of it.
//
// The table is live. The frozen figures are the cheapest US shop price of each Play Booster box in data/public/store-history.json (shops
// only, never eBay or TCGplayer) on 31 October and 29 December 2026; the preorder ones are its first and latest reads. The dates of 2027
// are Wizards of the Coast's own (magic.wizards.com, read 29 December 2026). No forecast anywhere.
import Link from "@/components/Link";
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import { packsForLabel } from "@/lib/packs";
import type { RegionInfo } from "@/lib/regions";
import { formatRelease } from "@/lib/release";
import { SET_BY_CODE } from "@/lib/sets";
import { storyBars, storyFigures, storyShelf, storyTimeline } from "@/lib/story";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { atText, Checklist, GuideBody, guideHref, Lede, LiveBlock, NextLinks, OnDay, productHref, Prose, StackTable, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection, SetLink } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("magic-2026-sets-ranked-by-box-price")!;

/** The year's seven sets in release order. */
const CODES = ["ecl", "tmt", "sos", "msh", "hob", "fra", "trk"] as const;

/** Cheapest US shop price of the Play Booster box, in cents: 31 October and 29 December 2026. */
export const YEAR_END: readonly { code: (typeof CODES)[number]; then: number; now: number; shops: number }[] = [
  { code: "sos", then: 12825, now: 12500, shops: 24 },
  { code: "hob", then: 12261, now: 11500, shops: 72 },
  { code: "fra", then: 11395, now: 10999, shops: 102 },
  { code: "trk", then: 11695, now: 10499, shops: 123 },
  { code: "ecl", then: 9788, now: 10000, shops: 97 },
  { code: "tmt", then: 9734, now: 10000, shops: 104 },
  { code: "msh", then: 9500, now: 9999, shops: 112 },
];

const Story = ({ html }: { html: string }) => <div className="my-6" dangerouslySetInnerHTML={{ __html: html }} />;
const usd = (c: number) => money(c, "US");
const name = (code: string) => SET_BY_CODE.get(code)!.name;

const cheapest = (rows: readonly ProductCardData[] | undefined, code: string): ProductCardData | null =>
  (rows ?? []).filter((p) => p.setCode === code && (p.lowestPriceCents ?? 0) > 0).sort((a, b) => a.lowestPriceCents! - b.lowestPriceCents!)[0] ?? null;

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const m = (p: ProductCardData) => money(p.lowestPriceCents!, r.market);
  const row = CODES.map((c) => ({
    s: SET_BY_CODE.get(c)!,
    play: cheapest(data.byType?.["Play Booster Box"], c),
    collector: cheapest(data.byType?.["Collector Booster Box"], c),
    bundle: cheapest(data.byType?.["Bundle"], c),
  })).sort((a, b) => (b.play?.lowestPriceCents ?? 0) - (a.play?.lowestPriceCents ?? 0));
  const priced = row.filter((x) => x.play);
  const low = priced.at(-1) ?? null;
  const top = priced[0] ?? null;
  const cell = (p: ProductCardData | null, what: string) =>
    p ? (
      <Link key={what} href={productHref(r, p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
        {m(p)}
        <span className="sr-only">: {what}</span>
      </Link>
    ) : (
      <span key={what} className="text-muted">
        none in stock
      </span>
    );
  const page = (code: string) => `/${r.region}/sets/${SET_BY_CODE.get(code)!.slug}`;
  const stop = (code: string, photo: number, text: string) => ({
    when: formatRelease(SET_BY_CODE.get(code)!.releaseDate) ?? "",
    title: `<a href="${page(code)}">${name(code)}</a>`,
    text,
    photo: { src: photo, alt: `${name(code)} Play Booster box` },
  });
  return {
    intro: (
      <Lede>
        {low?.play ? (
          <>
            The cheapest 2026 Magic booster box
            <OnDay iso={data.checked} /> is{" "}
            <Link href={productHref(r, low.play)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {low.s.name}
            </Link>{" "}
            at <strong>{m(low.play)}</strong>, {atText(low.play)}.{" "}
            {top?.play && top !== low ? (
              <>
                The dearest is {top.s.name} at <strong>{m(top.play)}</strong>.{" "}
              </>
            ) : null}
          </>
        ) : (
          <>None of the seven 2026 booster boxes is in stock at the shops we compare right now. </>
        )}
        Seven sets came out in 2026. Here they are by what a sealed box costs, what changed since Halloween, and the dates to know for 2027.
      </Lede>
    ),
    sections: [
      {
        id: "ranked",
        title: "Every 2026 Magic set, dearest box first",
        live: true,
        body: (
          <>
            <Story
              html={storyShelf([
                { src: 675555, alt: "Secrets of Strixhaven Play Booster box", href: page("sos") },
                { src: 692960, alt: "The Hobbit Play Booster box", href: page("hob") },
                { src: 692980, alt: "Reality Fracture Play Booster box", href: page("fra") },
                { src: 706138, alt: "Star Trek Play Booster box", href: page("trk") },
                { src: 675603, alt: "Marvel Super Heroes Play Booster box", href: page("msh") },
              ])}
            />
            <LiveBlock r={r} checked={data.checked}>
              <StackTable
                caption={`The seven Magic sets of 2026 and the cheapest Play Booster box, Collector Booster box and Bundle of each in ${r.inName} today`}
                head={["Set", "Play box", "Per pack", "Collector box", "Bundle"]}
                rows={row.map(({ s, play, collector, bundle }) => {
                  const packs = play ? packsForLabel(play.productType, play.setCode, play.name) : null;
                  return {
                    key: s.code,
                    th: <SetLink r={r} slug={s.slug}>{s.name}</SetLink>,
                    cells: [
                      cell(play, `cheapest Play Booster box of ${s.name}`),
                      play && packs ? money(Math.round(play.lowestPriceCents! / packs), r.market) : "—",
                      cell(collector, `Collector Booster box of ${s.name}`),
                      cell(bundle, `Bundle of ${s.name}`),
                    ],
                  };
                })}
              />
            </LiveBlock>
            <Prose>
              <p>
                Every one of these Play Booster boxes holds 30 packs, so the box price and the pack price give the same order. A high price here means shops ask more for that
                box today. It does not say the cards inside are better, and it is not a review of how the set plays.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "moved",
        title: "What two months did to the prices",
        body: (
          <>
            <Story
              html={storyFigures([
                { show: "$33 → $25", label: "gap between the dearest and the cheapest 2026 box, 31 October to 29 December" },
                { show: "4 of 7", label: "boxes cheaper than on Halloween" },
                { show: "$11.96", label: "off Star Trek, the biggest drop" },
              ])}
            />
            <Story
              html={storyBars(
                "Cheapest US shop price of a Play Booster box on 29 December 2026",
                YEAR_END.map((x) => ({
                  label: name(x.code),
                  value: x.now,
                  show: usd(x.now),
                  before: x.then,
                  beforeShow: `${usd(x.then)} on 31 October`,
                  note: `${x.shops} shops in stock`,
                })),
              )}
            />
            <Prose>
              <p>
                The four dearest boxes got cheaper and the three cheapest crept up, so the year closes with the sets bunched together. On 31 October,{" "}
                {name("sos")} cost {usd(3325)} more than {name("msh")}. On 29 December it cost {usd(2501)} more.
              </p>
              <p>
                {name("trk")} is the one 2026 set we watched all the way through its release. Its cheapest box cost {usd(11695)} two weeks before, touched {usd(9000)} on 14 November, the day
                after release, and returned to {usd(10499)} at the end of December. {name("fra")}, a month older, dipped to {usd(9999)} for Black Friday and climbed back to{" "}
                {usd(10999)}. The lowest price of a box did not last long on either.
              </p>
              <p>
                Look at the number of shops too. {name("sos")} is the dearest box and also the hardest to find: 24 US shops had it on 29 December, down from 31 on
                Halloween, against 123 for {name("trk")}.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "year",
        title: "The year in order",
        body: (
          <Story
            html={storyTimeline([
              stop("ecl", 656312, `The first box of the year, and still one of the three cheapest: ${usd(10000)} on 29 December, at 97 shops.`),
              stop("tmt", 657849, `The one that briefly went lowest of all. One US shop asked ${usd(7500)} on 7 November, and it was gone two days later.`),
              stop("sos", 675555, `The dearest Play box of 2026 at ${usd(12500)}. The cheapest shop asked ${usd(14000)} for most of the ten days before that, so check the page before you buy.`),
              stop("msh", 675603, `The cheapest of the year by one cent at ${usd(9999)}, and in stock at 112 shops.`),
              stop("hob", 692960, `Its Collector box is the year’s dearest at about ${usd(55600)}, while the Play box fell from ${usd(12261)} to ${usd(11500)}.`),
              stop("fra", 692980, `It went down to ${usd(9999)} over the Black Friday weekend and returned to ${usd(10999)} by the end of December, at 102 shops.`),
              stop("trk", 706138, `The newest, sold by more shops than any other 2026 box: 123 of them, from ${usd(10499)}.`),
            ])}
          />
        ),
      },
      {
        id: "which",
        title: "Which 2026 box should you buy?",
        body: (
          <>
            <Checklist
              items={[
                <>
                  <strong>To draft with friends for the least money:</strong> buy whichever of the three cheapest boxes you like best. On 29 December they were one cent apart, so the
                  set matters more than the price.
                </>,
                <>
                  <strong>To build Standard decks:</strong> any of the seven is safe from the rotation of 29 January. The sets that leave are from 2023 and 2024.
                </>,
                <>
                  <strong>To open the special versions of cards:</strong> compare the Collector box column. {name("fra")} and {name("trk")} were the two cheapest Collector boxes of
                  the year on 29 December, both under {usd(38000)}.
                </>,
                <>
                  <strong>To give as a present:</strong> a Bundle costs less than half a box, comes with a die and a storage box, and six of the seven were under {usd(4500)} on 29 December.
                </>,
                <>
                  <strong>If the box you want is above its price here:</strong> set a price alert on its page. You get an email when a shop goes below your number.
                </>,
              ]}
            />
            <Prose>
              <p>
                We do not say which box will go up. Nobody can see that in a price table, and a sealed box is a poor place for money you will need.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "2027",
        title: "Magic in 2027: the sets with a date",
        body: (
          <>
            <Story
              html={storyTimeline([
                {
                  when: "5 February 2027",
                  title: `<a href="${page("nau")}">Nauctis: The Sunken Realm</a>`,
                  text: `Prerelease events from 29 January. A preordered Play box fell from ${usd(17999)} at the first shop to list it in November to ${usd(10799)} on 29 December.`,
                  photo: { src: 733551, alt: "Nauctis: The Sunken Realm Play Booster box" },
                },
                {
                  when: "9 April 2027",
                  title: `<a href="${page("mdd")}">Marvel: Darkhold Destiny</a>`,
                  text: `Ten US shops take preorders already, from ${usd(12799)}. That price has not moved since the first of them listed it.`,
                  photo: { src: 723263, alt: "Marvel: Darkhold Destiny Play Booster box" },
                },
                { when: "4 June 2027", title: "Kamigawa: Titanbreach", text: "Announced with a date. No shop we read sells a box yet.", soon: true },
                { when: "6 August 2027", title: "A Universes Beyond set, not named yet", text: "Wizards has given the date and kept the name back.", soon: true },
                { when: "1 October 2027", title: "Zhalfir", text: "Announced with a date. No shop we read sells a box yet.", soon: true },
                { when: "19 November 2027", title: "A second Universes Beyond set, not named yet", text: "The last release date of the year.", soon: true },
              ])}
            />
            <Prose>
              <p>
                These dates are <a href="https://magic.wizards.com/en/news">Wizards of the Coast’s own</a>, as announced by 29 December 2026. {" "}
                <Link href={guideHref(r, "magic-release-dates-preorder-calendar")} prefetch={false}>
                  Our release calendar
                </Link>{" "}
                lists every set with preorders open and is the page to check if a date changes.
              </p>
              <p>
                The Nauctis preorder is worth a thought. The first shop to list a box asked {usd(17999)}. Seven weeks later 25 shops had it and the cheapest asked {usd(10799)}. When
                only one or two shops sell a new set, there is no competition to compare yet.
              </p>
            </Prose>
            <NextLinks
              links={[
                { href: guideHref(r, "nauctis-mtg-which-product-to-buy"), label: "Nauctis: which product to buy", icon: "arrow-right" },
                { href: guideHref(r, "mtg-standard-rotation-2027"), label: "The seven sets that leave Standard", icon: "calendar" },
                { href: guideHref(r, "mtg-booster-box-prices"), label: "Booster box prices, every set", icon: "tag" },
              ]}
            />
          </>
        ),
      },
      faqSection([
        {
          q: "How many Magic sets came out in 2026?",
          a: "Seven sets with Play Booster boxes: Lorwyn Eclipsed, Teenage Mutant Ninja Turtles, Secrets of Strixhaven, Marvel Super Heroes, The Hobbit, Reality Fracture and Star Trek.",
        },
        {
          q: "Which 2026 Magic set is the most expensive to buy sealed?",
          a: `On 29 December 2026 the dearest Play Booster box was Secrets of Strixhaven at ${usd(12500)}, and the dearest Collector Booster box was The Hobbit at about ${usd(55600)}. The table on this page shows today’s prices.`,
        },
        {
          q: "What is the first Magic set of 2027?",
          a: "Nauctis: The Sunken Realm, in shops on 5 February 2027. Its prerelease events start on 29 January.",
        },
        {
          q: "Do Magic boxes get cheaper after release?",
          a: "Star Trek did: its cheapest US box fell from $116.95 two weeks before release to $90.00 the day after, then came back to $104.99 by the end of December. That is one set, not a rule.",
        },
      ]),
      whereToBuy(r),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
