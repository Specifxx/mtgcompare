// Guide: Draft Night or a Play Booster box for a draft at home (2026-12-22). What the Draft Night box holds and how many it seats, from
// Wizards' Collecting articles (Star Trek, The Hobbit, Marvel Super Heroes, read 22 December 2026): 12 Play Boosters, 1 Collector
// Booster and 90 basic lands for a four-player Pick-Two Draft, against 30 Play Boosters in the box. Then, set by set from the
// region's open prices, the kit's price per player beside the box's and beside twelve loose packs.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { money, plural } from "@/lib/format";
import { packsForLabel } from "@/lib/packs";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Decisions, FactRows, GuideBody, guideHref, Lede, LiveBlock, NextLinks, NoneYet, productHref, Prose, StackTable, storesPhrase, typeHref, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection, SetLink } from "./kit-more";
import { cheapestBySet } from "./more-data";

const GUIDE = GUIDE_BY_SLUG.get("magic-draft-night-vs-play-booster-box")!;
const PLAYERS = 4;
const KIT_PACKS = 12;
const PACKS_EACH = 3;
const SOURCES = [
  { label: "Star Trek", url: "https://magic.wizards.com/en/news/feature/collecting-star-trek" },
  { label: "The Hobbit", url: "https://magic.wizards.com/en/news/feature/collecting-the-hobbit" },
  { label: "Marvel Super Heroes", url: "https://magic.wizards.com/en/news/feature/collecting-marvel-super-heroes" },
];

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const m = (c: number) => money(c, r.market);
  const of = (label: string) => cheapestBySet(data.byType?.[label] ?? [], 60);
  // Draft Night began with Lorwyn Eclipsed (January 2026): a listing filed under an older set is a mislabelled one.
  const kits = of("Draft Night").filter((x) => x.releaseDate >= "2026-01-01");
  const boxes = new Map(of("Play Booster Box").map((x) => [x.code, x.p]));
  const packs = new Map(of("Play Booster Pack").map((x) => [x.code, x.p]));
  const rows = kits.map((k) => {
    const box = boxes.get(k.code) ?? null;
    const count = box ? packsForLabel("Play Booster Box", k.code, box.name) : null;
    const loose = packs.get(k.code) ?? null;
    return {
      ...k,
      box,
      /** Three packs at the box's own price per pack: what a drafter costs out of a box you use up. */
      boxEach: box && count ? Math.round((box.lowestPriceCents! / count) * PACKS_EACH) : null,
      kitEach: Math.round(k.p.lowestPriceCents! / PLAYERS),
      loose12: loose ? loose.lowestPriceCents! * KIT_PACKS : null,
    };
  });
  const lead = rows.find((x) => x.box && x.releaseDate <= data.today) ?? rows.find((x) => x.box) ?? null;
  const kitHref = typeHref(r, "draft-night");
  const boxHref = typeHref(r, "play-booster-box");
  const upfront = rows.filter((x) => x.box && x.p.lowestPriceCents! < x.box.lowestPriceCents!).length;
  const paired = rows.filter((x) => x.box).length;

  return {
    intro: (
      <Lede>
        For <strong>four players and one evening</strong>, Draft Night is the ready-made answer: 12 Play Boosters, a Collector Booster and 90 basic lands in one box. A Play Booster box
        holds <strong>30 packs</strong> and no lands, so it seats more people or lasts more than one night.{" "}
        {lead ? (
          <>
            For {lead.name}, the newest set with both in stock at {storesPhrase(r)}, Draft Night is <strong>{m(lead.p.lowestPriceCents!)}</strong> today and the booster box is{" "}
            <strong>{m(lead.box!.lowestPriceCents!)}</strong>.
          </>
        ) : (
          <>Today’s prices in {r.inName} are below.</>
        )}
      </Lede>
    ),
    sections: [
      {
        id: "whats-inside",
        title: "What’s in a Draft Night box, and in a booster box",
        body: (
          <>
            <FactRows
              rows={[
                {
                  key: "kit",
                  figure: 12,
                  unit: "packs",
                  title: "Draft Night",
                  body: "12 Play Boosters, 1 Collector Booster, 90 non-foil basic lands, 10 non-foil double-sided tokens and a draft insert. Wizards made it for a Pick-Two Draft with four players.",
                },
                { key: "box", figure: 30, unit: "packs", title: "Play Booster box", body: "30 Play Boosters in recent sets. No basic lands to build decks with and no Collector Booster." },
              ]}
            />
            <Prose>
              <p>
                Pick-Two Draft is made for a small table: each player takes two cards from a pack before passing it, instead of one. Twelve packs between four players is three each. The spare
                Collector Booster makes a natural prize for the winner.
              </p>
            </Prose>
            <p className="text-xs leading-5 text-muted">
              Contents from Wizards of the Coast’s Collecting articles for{" "}
              {SOURCES.map((s, i) => (
                <span key={s.url}>
                  {i > 0 && (i === SOURCES.length - 1 ? " and " : ", ")}
                  <a href={s.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                    {s.label}
                  </a>
                </span>
              ))}
              , read 22 December 2026. Check the listing for other sets.
            </p>
          </>
        ),
      },
      {
        id: "set-by-set",
        title: `Draft Night and booster box prices in ${r.inName} today`,
        live: true,
        body: (
          <>
            <Prose>
              <p>
                Newest set first. The last two columns are what each drafter costs: the kit’s price split four ways, and three packs at the box’s own price per pack. The box figure only holds
                if you use the whole box.
              </p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              {rows.length ? (
                <StackTable
                  caption={`The cheapest Draft Night box and Play Booster box of each set in ${r.inName} today, and the cost per player`}
                  head={["Set", "Draft Night", "Play Booster box", "Per player, Draft Night", "Per player, box"]}
                  rows={rows.slice(0, 12).map((x) => ({
                    key: x.code,
                    th: (
                      <>
                        <SetLink r={r} slug={x.slug}>{x.name}</SetLink>
                        {x.releaseDate > data.today && <span className="block text-xs font-normal text-muted">Pre-order</span>}
                      </>
                    ),
                    cells: [
                      <Link key="k" href={productHref(r, x.p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                        {m(x.p.lowestPriceCents!)}
                        <span className="sr-only"> for {x.name} Draft Night</span>
                      </Link>,
                      x.box ? (
                        <Link key="b" href={productHref(r, x.box)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                          {m(x.box.lowestPriceCents!)}
                          <span className="sr-only"> for {x.name} Play Booster box</span>
                        </Link>
                      ) : (
                        <span key="b" className="text-muted">none open</span>
                      ),
                      <span key="ke">{m(x.kitEach)}</span>,
                      <span key="be">{x.boxEach != null ? m(x.boxEach) : "—"}</span>,
                    ],
                  }))}
                />
              ) : (
                <NoneYet>No Draft Night box is in stock at the stores we compare right now.</NoneYet>
              )}
            </LiveBlock>
            {paired > 0 && (
              <Prose>
                <p>
                  Draft Night is the smaller bill up front in {upfront === paired && paired > 1 ? "all" : `${upfront} of the`} {plural(paired, "set")} with both open in {r.inName} today.
                  {lead?.boxEach != null && lead.kitEach > lead.boxEach && (
                    <>
                      {" "}
                      Per player the box is cheaper for {lead.name}, {m(lead.boxEach)} against {m(lead.kitEach)}, but Draft Night’s price also covers the lands and the Collector Booster.
                    </>
                  )}
                </p>
              </Prose>
            )}
            <NextLinks
              links={[
                ...(kitHref ? [{ href: kitHref, label: `Every Draft Night box in ${r.inName}`, icon: "arrow-right" as const }] : []),
                ...(boxHref ? [{ href: boxHref, label: "Every Play Booster box", icon: "arrow-right" as const }] : []),
              ]}
            />
          </>
        ),
      },
      {
        id: "loose-packs",
        title: "Or just buy twelve loose packs?",
        body: (
          <>
            <Prose>
              {lead?.loose12 != null ? (
                <p>
                  Twelve loose {lead.name} Play Boosters at today’s cheapest price in {r.inName} come to <strong>{m(lead.loose12)}</strong>, against {m(lead.p.lowestPriceCents!)} for Draft Night
                  {lead.loose12 < lead.p.lowestPriceCents! ? `. That saves ${m(lead.p.lowestPriceCents! - lead.loose12)}, without the lands or the Collector Booster` : ", so the kit is the better deal even before its lands and Collector Booster"}.
                </p>
              ) : (
                <p>Twelve loose Play Boosters are the same packs without the lands, the tokens or the Collector Booster.</p>
              )}
              <p>
                If someone in the group already has a box of basic lands, loose packs are a fair way to do it. If nobody does, 90 lands are the part of the kit you would miss most: every drafter needs
                lands to finish a deck. A store may also not have twelve packs of one set at its lowest price, so check the stock before you count on it.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "which-one",
        title: "Which one should you buy?",
        body: (
          <Decisions
            rows={[
              { when: "Four of you, one night", then: <>Draft Night. Nothing else to buy, and the Collector Booster is a prize.</> },
              { when: "Six to ten players", then: <>A Play Booster box. At three packs each, 30 packs seat up to ten; you’ll need your own basic lands.</> },
              { when: "Four of you, more than once", then: <>A Play Booster box covers two four-player drafts (24 packs) with six packs left over.</> },
              { when: "Two players", then: <>Neither is made for it. Two Jumpstart packs each make a ready deck: see <Link href={guideHref(r, "mtg-jumpstart-box-prices")}>Jumpstart boxes compared</Link>.</> },
              { when: "It’s a gift for one person", then: <>A Bundle or a Gift Bundle suits one person better: <Link href={guideHref(r, "magic-bundle-vs-gift-bundle")}>how they differ</Link>.</> },
            ]}
          />
        ),
      },
      faqSection([
        { q: "What is in a Magic Draft Night box?", a: "12 Play Boosters, 1 Collector Booster, 90 non-foil basic lands, 10 double-sided tokens and a draft insert, by Wizards of the Coast’s contents lists." },
        { q: "How many players is Draft Night for?", a: "Four. Wizards made it for a Pick-Two Draft, where each player takes two cards from a pack before passing it on." },
        { q: "Can you draft with a Play Booster box?", a: "Yes. A recent box holds 30 Play Boosters, enough for ten players at three packs each. It has no basic lands to build decks with, so bring your own." },
        {
          q: `How much is a Draft Night box in ${r.inName}?`,
          a: lead ? `${lead.name} Draft Night is ${m(lead.p.lowestPriceCents!)} today at the cheapest place MTG Compare checks. The table above has every other set in stock.` : "None is in stock at the stores we compare right now.",
        },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Draft Night", label: "Draft Night boxes" },
        links: [
          { href: guideHref(r, "mtg-booster-box-prices"), label: "Booster box prices" },
          { href: guideHref(r, "how-many-packs-in-magic-products"), label: "How many packs in each product" },
        ],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
