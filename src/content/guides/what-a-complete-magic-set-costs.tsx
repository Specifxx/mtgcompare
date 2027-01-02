// Guide: what one of every card in a Magic set costs, every main set since 2023 ranked (lib/set-costs.ts, TCGplayer's US market price, read
// from data/cards at every render). No trend, no forecast, and a box is never said to return its price.
import Link from "next/link";
import type { RegionInfo } from "@/lib/regions";
import { CARDS_HUB, readSets, usd } from "@/lib/cards";
import { setCostHref, setCosts } from "@/lib/set-costs";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Decisions, GuideBody, guideHref, Lede, NextLinks, Note, Prose, StackTable, typeHref, type BodyProps, type GuideOutline } from "./kit";
import { faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("what-a-complete-magic-set-costs")!;
const FROM = "2023-01-01";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep");
const whole = (cents: number) => `US$${Math.round(cents / 100).toLocaleString("en-US")}`;

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const asOf = readSets().generatedAt;
  const sets = setCosts(FROM, (asOf || data.today).slice(0, 10));
  const low = sets[0];
  const high = sets[sets.length - 1];
  const mid = sets[Math.floor((sets.length - 1) / 2)];
  const newest = [...sets].sort((a, b) => b.released.localeCompare(a.released))[0];
  const gap = [...sets].sort((a, b) => b.all / b.plain - a.all / a.plain)[0];
  const heavy = [...sets].sort((a, b) => b.topShare - a.topShare)[0];

  return {
    intro: sets.length ? (
      <Lede>
        <strong>
          One of every ordinary card in a Magic set costs about {whole(mid.plain)} on {day(asOf)}.
        </strong>{" "}
        That is the middle of the {sets.length} main sets since 2023. The cheapest to finish is {low.name} at {whole(low.plain)} and the dearest is {high.name} at {whole(high.plain)}, by TCGplayer’s
        market price.
      </Lede>
    ) : (
      <Lede>Today’s card prices could not be read, so there is no total to show. Every set’s cards are on the card price pages.</Lede>
    ),
    sections: [
      {
        id: "ranking",
        title: "Every main set, cheapest to finish first",
        live: true,
        body: (
          <>
            <Prose>
              <p>
                The first price buys one of each ordinary card: no borderless, no showcase, no foil unless that is the cheaper copy. The second buys one of everything TCGplayer prices in the set, special
                versions included. Commander, Jumpstart and very small sets are left out.
              </p>
            </Prose>
            <StackTable
              caption="Cost of one of every card in each main Magic set released since 2023, TCGplayer market price, US dollars"
              head={["Set", "Ordinary cards", "One of each", "Every version"]}
              rows={sets.map((s) => ({
                key: s.slug,
                th: (
                  <Link prefetch={false} href={setCostHref(s.slug)}>
                    {s.name}
                  </Link>
                ),
                cells: [String(s.cards), <strong key="p">{whole(s.plain)}</strong>, whole(s.all)],
              }))}
            />
            <Note>
              One copy of each card, not the four a deck can hold. Basic lands with several pictures count as special versions. Prices are for Near Mint single cards and leave out postage, which adds up fast
              when the cards come from twenty sellers.
            </Note>
          </>
        ),
      },
      {
        id: "where-the-money-is",
        title: "A few cards carry the bill",
        live: true,
        body: heavy ? (
          <>
            <Prose>
              <p>
                A complete set sounds like hundreds of equal purchases, and it isn’t. In {heavy.name}, the five dearest ordinary cards are {heavy.topShare}% of the total. Here is the dearest card in
                each of the newest sets, and how much its top five come to:
              </p>
            </Prose>
            <StackTable
              caption="The dearest ordinary card in each of the eight newest sets, and the share of the set’s cost its top five cards make up"
              head={["Set", "Dearest card", "Price", "Top five"]}
              rows={[...sets]
                .sort((a, b) => b.released.localeCompare(a.released))
                .slice(0, 8)
                .map((s) => ({
                  key: s.slug,
                  th: s.name,
                  cells: [
                    <Link key="c" prefetch={false} href={s.top.href}>
                      {s.top.name}
                    </Link>,
                    usd(s.top.cents),
                    `${s.topShare}%`,
                  ],
                }))}
            />
            <Prose>
              <p>
                That tells you how to go about it. Buy the commons and uncommons together, as a bundle from one seller if you can. Then take your time over the handful that matter.
              </p>
            </Prose>
          </>
        ) : (
          <Prose>
            <p>
              Look a set up on the <Link prefetch={false} href={CARDS_HUB}>card price pages</Link> to see its dearest cards.
            </p>
          </Prose>
        ),
      },
      {
        id: "every-version",
        title: "Collecting every version is another hobby",
        body: gap ? (
          <Prose>
            <p>
              The last column of the first table is there as a warning. In {gap.name} the ordinary set is {whole(gap.plain)} and every version is {whole(gap.all)}, about{" "}
              {Math.round(gap.all / gap.plain).toLocaleString("en-US")} times as much. Numbered cards and rare foils do that by themselves, and a few of them have fewer copies than there are people trying to
              finish the set.
            </p>
            <p>
              Decide which set you’re collecting before you buy the first card. “One of each, any version” is a goal you can reach. “Master set” on a modern release mostly isn’t.
            </p>
          </Prose>
        ) : (
          <Prose>
            <p>Special versions cost many times what the ordinary cards do. Decide which you are collecting before you start.</p>
          </Prose>
        ),
      },
      {
        id: "box-or-singles",
        title: "Should you open boxes or buy the singles?",
        body: (
          <>
            <Decisions
              rows={[
                { when: "You want the finished set", then: <>Buy singles. One box leaves you well short, and the second is mostly cards you already have.</> },
                { when: "You want to open packs as well", then: <>One Play Booster box, then singles for the gaps. It gets you most of the commons and uncommons and it’s more fun than a bulk lot.</> },
                { when: "You have friends who collect", then: <>Split a case and trade your spares. That is the one way boxes come close.</> },
                { when: "The set came out this month", then: <>Wait if you can. By the third week more people have opened packs, so there are more copies to choose from.</> },
              ]}
            />
            <Prose>
              <p>
                {newest ? (
                  <>
                    Take {newest.name}, the newest. All {newest.cards} ordinary cards come to {whole(newest.plain)}.{" "}
                  </>
                ) : null}
                Compare that with <Link prefetch={false} href={(typeHref(r, "play-booster-box") ?? `/${r.region}/sealed`)}>what a Play Booster box costs in {r.inName} today</Link> before you start tearing foil.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "checklist",
        title: "Keeping track",
        body: (
          <Prose>
            <p>
              Each set’s page here has a checklist you can download: number, name, rarity and an empty column for what you have. It opens in any spreadsheet. Sort your cards by collector number, because that
              is how the list runs, and how every binder ends up in the end. <Link prefetch={false} href={CARDS_HUB}>Pick your set</Link> and the button is near the top.
            </p>
          </Prose>
        ),
      },
      faqSection([
        {
          q: "How much does a complete Magic set cost?",
          a: sets.length
            ? `One of every ordinary card costs between ${whole(low.plain)} (${low.name}) and ${whole(high.plain)} (${high.name}) for main sets since 2023, by TCGplayer’s market price on ${day(asOf)}.`
            : "It depends on the set. Each set’s page adds up its cards at today’s TCGplayer market price.",
        },
        { q: "Does one booster box complete a Magic set?", a: "No. You will have most commons and uncommons, and only some of the rares and mythics." },
        { q: "What is a master set?", a: "One of every version of every card: ordinary, foil, borderless, showcase and the rest. On modern sets it costs many times what the ordinary set does." },
      ]),
      {
        id: "next",
        title: "Next",
        body: (
          <NextLinks
            links={[
              { href: CARDS_HUB, label: "Every set’s cards and prices", icon: "search" },
              { href: (typeHref(r, "play-booster-box") ?? `/${r.region}/sealed`), label: `Play Booster boxes in ${r.inName}`, icon: "tag" },
              { href: guideHref(r, "magic-card-condition-guide"), label: "Which condition to buy", icon: "arrow-right" },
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
