// Guide: the four Nauctis Commander decks side by side (2027-01-01, owner: "get our SEO up for them as well when a new set comes out").
// Google already put our four deck pages on page one before release, and "best nauctis commander" had no page to land on.
//
// Facts, read 1 January 2027: Wizards' "Collecting Nauctis" (what a deck holds, both list prices, the dates). Colors and themes are printed
// on the deck boxes, as NerdSnack and Elder Decks read them. Commander names are NOT confirmed by Wizards: they are the reported ones, each labelled so,
// with the reporter linked. No decklist and no value is claimed. The Noble Serpent and Xeketh are on Scryfall's list of the set.
import Link from "@/components/Link";
import type { ProductCardData } from "@/lib/data";
import { dayMonthYear, money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import { WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, OnDay, productHref, Prose, StackTable, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("nauctis-commander-decks")!;
const RELEASE = "2027-02-05";
const READ = "2027-01-01";

export const NAUCTIS_DECKS: readonly { key: string; name: string; colors: string; plan: string; who: string; commanders: string; like: string }[] = [
  {
    key: "merfolk-regiment",
    name: "Merfolk Regiment",
    colors: "Green, white and blue",
    plan: "Go wide with Merfolk, then tap them to convoke",
    who: "Merfolk",
    commanders: "Captain Hanno Corolean; Bala, Hammer of Halsia",
    like: "filling the board with small creatures and winning together",
  },
  {
    key: "terrors-of-the-abyss",
    name: "Terrors of the Abyss",
    colors: "Black, green and blue",
    plan: "Discard and mill, then bring sea monsters back",
    who: "Sea monsters",
    commanders: "The Noble Serpent; Xeketh, Revenist Faithful",
    like: "enormous creatures and using your graveyard",
  },
  {
    key: "blood-in-the-water",
    name: "Blood in the Water",
    colors: "Blue and red",
    plan: "Attack with Sharks, make Blood tokens and discard",
    who: "Sharks",
    commanders: "Shredmouth, Captain's Shark; Carcha, War-Blooded",
    like: "attacking every turn and seeing new cards as you do",
  },
  {
    key: "seal-the-deal",
    name: "Seal the Deal",
    colors: "Red and white",
    plan: "Group hug: trade pain for Treasure",
    who: "Seals",
    commanders: "Gallorte, Hard Bargainer; The Cephaloporium",
    like: "making deals and politics at the table",
  },
];

const LINK = "underline underline-offset-2";
const isDeck = (p: ProductCardData) => p.productType === "Commander Deck";
const isPremium = (p: ProductCardData) => /premium/i.test(p.name);

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const out = data.today >= RELEASE;
  const decks = (data.byType?.set ?? []).filter(isDeck);
  const standard = decks.filter((p) => !isPremium(p));
  const premium = decks.filter(isPremium);
  const low = standard.find((p) => p.lowestPriceCents != null) ?? null;
  const deckOf = (key: string) => standard.find((p) => p.slug.endsWith(key)) ?? null;
  const usd = (c: number) => money(c, "US");
  return {
    intro: (
      <Lede>
        {low ? (
          <>
            Nauctis has four Commander decks, from <strong>{money(low.lowestPriceCents!, r.market)}</strong>
            <OnDay iso={data.checked} />:{" "}
          </>
        ) : (
          <>Nauctis has four Commander decks: </>
        )}
        Merfolk Regiment, Terrors of the Abyss (sea monsters), Blood in the Water (Sharks) and Seal the Deal (Seals). They {out ? "came" : "come"} out on{" "}
        <strong>5 February 2027</strong>.
      </Lede>
    ),
    sections: [
      {
        id: "compare",
        title: "The four Nauctis decks compared",
        body: (
          <>
            <StackTable
              align="left"
              caption="The four Nauctis Commander decks"
              head={["Deck", "Colors", "How it plays"]}
              rows={NAUCTIS_DECKS.map((d) => {
                const p = deckOf(d.key);
                return {
                  key: d.key,
                  th: p ? (
                    <Link href={productHref(r, p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                      {d.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{d.name}</span>
                  ),
                  cells: [<span key="c">{d.colors}</span>, <span key="p">{d.plan}</span>],
                };
              })}
            />
            <Prose>
              <p>
                The colors and the plan are printed on the boxes, as read by{" "}
                <a href="https://nerdsnack.com/nauctis-commander-decks/" rel="nofollow noopener" className={LINK}>
                  NerdSnack
                </a>{" "}
                and{" "}
                <a href="https://www.elderdecks.com/blog/nauctis-commander-decks" rel="nofollow noopener" className={LINK}>
                  Elder Decks
                </a>
                .
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "prices",
        title: "What each deck costs today",
        live: true,
        body: (
          <LiveBlock r={r} checked={data.checked}>
            <CardTable r={r} perPack={false} caption={`Nauctis Commander decks in ${r.inName} today`} products={standard} empty="No store we compare has a Nauctis Commander deck open right now." />
          </LiveBlock>
        ),
      },
      {
        id: "which",
        title: "Which Nauctis deck should you get?",
        body: (
          <Prose>
            <p>
              <strong>Pick by how you like to play.</strong> {out ? "All four are complete 100-card decks." : "Nobody outside Wizards has played the final decks yet, so any ranking by power is a guess."}
            </p>
            <ul>
              {NAUCTIS_DECKS.map((d) => (
                <li key={d.key}>
                  <strong>{d.name}</strong> if you enjoy {d.like}.
                </li>
              ))}
            </ul>
          </Prose>
        ),
      },
      {
        id: "commanders",
        title: "Who are the Nauctis commanders?",
        body: (
          <>
            <Prose>
              <p>
                Each deck has two new commanders, both in foil. <strong>Wizards had not named them when we last looked, on {dayMonthYear(READ)}.</strong> These are the
                names reported so far, and they can still change.
              </p>
            </Prose>
            <StackTable
              align="left"
              caption="Reported Nauctis commanders"
              head={["Deck", "Creatures", "Reported commanders"]}
              rows={NAUCTIS_DECKS.map((d) => ({ key: d.key, th: <span className="font-semibold">{d.name}</span>, cells: [<span key="w">{d.who}</span>, <span key="c">{d.commanders}</span>] }))}
            />
            <Prose>
              <p>
                Reported by{" "}
                <a href="https://www.mtgoracle.gg/news/nauctis-commander-decks" rel="nofollow noopener" className={LINK}>
                  MTG Oracle
                </a>
                . Two can already be read in full in our <Link href={guideHref(r, "nauctis-card-gallery")} prefetch={false}>Nauctis card gallery</Link>: The Noble Serpent
                returns a sea monster from your graveyard at each of your end steps, and Xeketh lets you sacrifice a creature to cast a sea monster for less.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "premium",
        title: "Is the Premium Edition worth the extra?",
        live: true,
        body: (
          <>
            <Prose>
              <p>
                <strong>It is the same 100 cards, all in foil, with borderless commanders.</strong> It plays no better: in the standard deck
                only the two commanders are foil.
                {r.region === "us" ? (
                  <>
                    {" "}
                    Wizards&rsquo; list price is {usd(7999)}, against {usd(4999)} for the standard deck.
                  </>
                ) : null}
              </p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              <CardTable r={r} perPack={false} caption={`Nauctis Premium Edition decks in ${r.inName} today`} products={premium} empty="No store we compare has a Premium Edition deck open right now." />
            </LiveBlock>
          </>
        ),
      },
      faqSection([
        {
          q: "Are the Nauctis Commander decklists out?",
          a: out
            ? "Each deck's full list is printed on Wizards of the Coast's site. Check the list there before you buy a deck for one card."
            : `Not officially, as of ${dayMonthYear(READ)}. Lists that are going around come from leaked photos, and Wizards of the Coast has not confirmed them.`,
        },
        { q: "What is in a Nauctis Commander deck?", a: "100 cards ready to play, two of them new foil commanders and ten more new to Magic, with ten double-sided tokens, a reference card and a deck box." },
        { q: "Can I buy all four decks together?", a: "Yes. Some stores sell a set of four, which is listed on the pre-order page with its own price. Add up the four single decks first: the set is not always the cheaper way." },
        { q: "Are the Commander decks legal in Standard?", a: "No. Their new cards are legal in Commander, Legacy and Vintage. Cards that are also in the main set follow that set's rules." },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Nauctis Commander Deck", label: "Nauctis Commander decks on TCGplayer" },
        links: [{ href: `/${r.region}/preorders/nauctis-the-sunken-realm`, label: "Every Nauctis pre-order price" }],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return (
    <>
      <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />
      <p className="mt-6 text-sm text-muted">
        Contents, list prices and dates:{" "}
        <a href={WIZARDS_COLLECTING_NAUCTIS.url} rel="noopener" className={LINK}>
          {WIZARDS_COLLECTING_NAUCTIS.label}
        </a>
        .
      </p>
      <NextLinks
        links={[
          { href: guideHref(r, "nauctis-mechanics-explained"), label: "Nauctis mechanics explained", icon: "search" },
          { href: guideHref(r, "nauctis-card-gallery"), label: "Every Nauctis card shown so far", icon: "search" },
          { href: guideHref(r, "commander-precon-price-guide"), label: "Every Commander precon by price", icon: "tag" },
        ]}
      />
    </>
  );
}
