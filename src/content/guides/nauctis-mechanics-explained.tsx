// Guide: what the Nauctis mechanics do (2027-01-01). The reveal question people ask before a set is out (RiftCompare's mechanics post was
// its best page for Radiance), and the one our Nauctis pages did not answer.
//
// Two kinds of fact, never mixed. SHOWN: read off cards Wizards has shown (data/launch/nauctis.json, from Scryfall, 1 January 2027): descend,
// Blood, sea monsters, exhaust, emerge. REPORTED: Dive, schooling, flow and Reef, from leaked cards as Draftsim explained them on
// 16 December 2026, in our own words and labelled. When Wizards publishes its mechanics article, rewrite REPORTED from it.
import Link from "@/components/Link";
import { dayMonthYear } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, Note, Prose, StackTable, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("nauctis-mechanics-explained")!;
const RELEASE = "2027-02-05";
const READ = "2027-01-01";
const DRAFTSIM = "https://draftsim.com/mtg-nauctis-mechanics/";

const REPORTED: readonly [string, string][] = [
  ["Dive", "A creature that dives can't be blocked until it deals combat damage while attacking. It stays that way from turn to turn."],
  ["Schooling", "When you cast a spell, you may take a +1/+1 counter off each of your creatures with schooling. Each counter becomes a 1/1 blue Fish."],
  ["Flow", "Pay the flow cost and discard the card to draw a card and put a +1/+1 counter on one of your creatures. Only when you could cast a sorcery."],
  ["Reef", "A new land type, on two-color lands that also have flow."],
];

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const out = data.today >= RELEASE;
  const want = ["Play Booster Box", "Bundle", "Commander Deck"];
  const boxes = want.flatMap((t) => (data.byType?.set ?? []).filter((p) => p.productType === t).slice(0, 1));
  return {
    intro: (
      <Lede>
        <strong>Dive is the headline Nauctis mechanic: a creature that dives can&rsquo;t be blocked until it deals combat damage.</strong> The set has no flying, so this is how
        creatures get past blockers. Schooling and flow are new too, while descend and Blood tokens return.
      </Lede>
    ),
    sections: [
      {
        id: "new",
        title: "New in Nauctis: Dive, schooling, flow and Reefs",
        body: (
          <>
            <StackTable
              align="left"
              caption="New Nauctis mechanics, as reported"
              head={["Mechanic", "What it does"]}
              rows={REPORTED.map(([a, b]) => ({ key: a, th: <span className="font-semibold">{a}</span>, cells: [<span key="b">{b}</span>] }))}
            />
            <Note>
              <strong>These four come from cards seen early, so the final wording can differ.</strong> The explanation is{" "}
              <a href={DRAFTSIM} rel="nofollow noopener">
                Draftsim&rsquo;s
              </a>
              , put in our own words. Wizards of the Coast had not published its rules for them when we last looked, on {dayMonthYear(READ)}.
            </Note>
          </>
        ),
      },
      {
        id: "dive",
        title: "How does Dive work in a game?",
        body: (
          <Prose>
            <p>
              Say your 3/2 dives this turn. You attack and nobody can block it. Once it deals its damage, it has come up for air and can be blocked again until something makes it
              dive another time.
            </p>
            <p>
              <strong>The difference from flying is that Dive runs out.</strong> A flyer gets past most blockers every turn. A diving creature gets one clean hit for each dive, so the
              moment you choose matters more. If you hold it back, it should still be underwater next turn.
            </p>
          </Prose>
        ),
      },
      {
        id: "descend",
        title: "What do descend and fathomless descent mean?",
        body: (
          <Prose>
            <p>
              <strong>Both count the permanent cards in your graveyard</strong>: creatures, lands, artifacts, enchantments and planeswalkers, but not instants or sorceries. They were
              last seen in The Lost Caverns of Ixalan in 2023, and both are on Nauctis cards already shown.
            </p>
            <ul>
              <li>
                <strong>Descend 8</strong> needs eight of them. Abyssal Lotus costs nothing, and with eight permanent cards in your graveyard you can exile it for three mana of one
                color.
              </li>
              <li>
                <strong>Fathomless descent</strong> counts every one. Tecton, Malignant Ruin costs one less for each, so a full graveyard can take its price from eight mana down to
                two.
              </li>
            </ul>
          </Prose>
        ),
      },
      {
        id: "sea-monsters",
        title: "Which creatures count as sea monsters?",
        body: (
          <Prose>
            <p>
              <strong>Krakens, Leviathans, Octopuses, Serpents and Whales.</strong> The Noble Serpent&rsquo;s own text says so. Sharks, Merfolk, Seals and Fish do not count. Older cards of
              those five types work with it, so a Kraken you already own fits the{" "}
              <Link href={guideHref(r, "nauctis-commander-decks")} prefetch={false}>
                Terrors of the Abyss deck
              </Link>
              .
            </p>
          </Prose>
        ),
      },
      {
        id: "returning",
        title: "What else is on the cards shown so far?",
        body: (
          <Prose>
            <ul>
              <li>
                <strong>Blood tokens:</strong> pay one mana, tap it, discard a card and sacrifice it to draw a card. Goramou the Coral-Taken makes one, and can put a land you discard
                onto the battlefield.
              </li>
              <li>
                <strong>Exhaust:</strong> a strong ability you can use once. Shimmering Citadel&rsquo;s draws two cards and gains 1 life.
              </li>
              <li>
                <strong>Devotion:</strong> Salinae, the Ocean Mother costs less for each blue mana symbol on your permanents.
              </li>
              <li>
                <strong>Emerge:</strong> Xeketh, Revenist Faithful gives it to your sea monsters. Sacrifice a creature, and the spell costs less by that creature&rsquo;s mana value.
              </li>
            </ul>
            <p>
              Read every one in our{" "}
              <Link href={guideHref(r, "nauctis-card-gallery")} prefetch={false}>
                Nauctis card gallery
              </Link>
              , which is updated each day.
            </p>
          </Prose>
        ),
      },
      {
        id: "prices",
        title: out ? "Nauctis prices today" : "Nauctis pre-order prices today",
        live: true,
        body: (
          <LiveBlock r={r} checked={data.checked}>
            <CardTable r={r} caption={`Nauctis products in ${r.inName} today`} products={boxes} empty="No store we compare has a Nauctis product open right now." />
          </LiveBlock>
        ),
      },
      faqSection([
        { q: "Does Nauctis have flying?", a: "Not in the main set, its designers said at MagicCon: Atlanta. Dive takes its place." },
        { q: "Is a diving creature the same as an unblockable one?", a: "Only until it deals combat damage while attacking. After that it can be blocked again, as Dive has been reported." },
        { q: "When does Nauctis come out?", a: "On 5 February 2027. Prerelease events run from 29 January to 4 February, and it reaches Magic: The Gathering Arena on 2 February." },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Nauctis Sunken Realm", label: "Nauctis on TCGplayer" },
        links: [{ href: `/${r.region}/preorders/nauctis-the-sunken-realm`, label: "Every Nauctis pre-order price" }],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return (
    <>
      <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />
      <NextLinks
        links={[
          { href: guideHref(r, "nauctis-commander-decks"), label: "The four Nauctis Commander decks", icon: "search" },
          { href: guideHref(r, "nauctis-mtg-which-product-to-buy"), label: "Which Nauctis product should you buy?", icon: "tag" },
        ]}
      />
    </>
  );
}
