// Guide: Magic Bundle vs Gift Bundle (2026-12-22). What each holds, from Wizards' own Collecting articles (Spider-Man, Marvel Super
// Heroes and The Hobbit, read 22 December 2026): the Gift Bundle is the Bundle plus one Collector Booster and a different promo card.
// So the live question is whether the extra costs less than a loose Collector Booster of the same set, answered set by set from the
// region's open prices. Prices only: no claim about what a card inside is worth.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { money, plural } from "@/lib/format";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Decisions, FactRows, GuideBody, guideHref, Lede, LiveBlock, NextLinks, NoneYet, Note, OnDay, productHref, Prose, StackTable, storesPhrase, typeHref, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection, SetLink } from "./kit-more";
import { cheapestBySet } from "./more-data";

const GUIDE = GUIDE_BY_SLUG.get("magic-bundle-vs-gift-bundle")!;
/**
 * The sets Wizards made a product called Gift Bundle for. Stores also type "Gift Bundle" for the named bundles of other sets (Star
 * Trek's Beam Me Up Bundle holds 8 Play Boosters, not 9; the Turtles' Pizza Bundle has its own extras), so those rows are left out:
 * they are not the Bundle plus one pack this guide compares.
 */
const GIFT_BUNDLE_SETS = new Set(["hob", "msh", "spm", "fin", "mh3", "lci", "bro", "ltr", "vow", "afr", "znr", "eld"]);
const SOURCES = [
  { label: "The Hobbit", url: "https://magic.wizards.com/en/news/feature/collecting-the-hobbit" },
  { label: "Marvel Super Heroes", url: "https://magic.wizards.com/en/news/feature/collecting-marvel-super-heroes" },
  { label: "Marvel’s Spider-Man", url: "https://magic.wizards.com/en/news/feature/collecting-marvels-spider-man" },
];

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const m = (c: number) => money(c, r.market);
  const of = (label: string) => cheapestBySet(data.byType?.[label] ?? [], 60);
  const giftProducts = (data.byType?.["Gift Bundle"] ?? []).filter((p) => p.setCode && GIFT_BUNDLE_SETS.has(p.setCode));
  const gifts = cheapestBySet(giftProducts, 60);
  const bundle = new Map(of("Bundle").map((x) => [x.code, x.p]));
  const pack = new Map(of("Collector Booster Pack").map((x) => [x.code, x.p]));
  /** Every set with both open today, newest first: the price gap, and the loose Collector Booster beside it. */
  const rows = gifts.flatMap((g) => {
    const b = bundle.get(g.code);
    if (!b) return [];
    const c = pack.get(g.code) ?? null;
    return [{ ...g, b, c, gap: g.p.lowestPriceCents! - b.lowestPriceCents! }];
  });
  const judged = rows.filter((x) => x.c);
  const wins = judged.filter((x) => x.gap < x.c!.lowestPriceCents!);
  const lead = judged.find((x) => x.releaseDate <= data.today) ?? judged[0] ?? null;
  const n = giftProducts.length;
  const giftHref = typeHref(r, "gift-bundle");
  const bundleHref = typeHref(r, "bundle");

  return {
    intro: (
      <Lede>
        {lead ? (
          <>
            For {lead.name}, the Gift Bundle costs{" "}
            {lead.gap === 0 ? (
              <strong>the same as</strong>
            ) : (
              <>
                <strong>{m(Math.abs(lead.gap))}</strong> {lead.gap > 0 ? "more" : "less"} than
              </>
            )}{" "}
            the Bundle in {r.inName}
            <OnDay iso={data.checked} />, and a loose Collector Booster, the pack it adds, is <strong>{m(lead.c!.lowestPriceCents!)}</strong>:{" "}
            {lead.gap < lead.c!.lowestPriceCents!
              ? "the Gift Bundle is the cheaper way to get one"
              : lead.gap > lead.c!.lowestPriceCents!
                ? "the Bundle and a loose pack come to less"
                : "both ways cost the same"}
            .{" "}
          </>
        ) : null}
        A Gift Bundle is the regular Bundle with one Collector Booster added and a different foil promo card. In recent sets both hold 9 Play Boosters and the same basic lands.
      </Lede>
    ),
    sections: [
      {
        id: "whats-inside",
        title: "What’s inside a Bundle and a Gift Bundle",
        body: (
          <>
            <Prose>
              <p>These are Wizards of the Coast’s own contents lists for three recent sets that sold both:</p>
            </Prose>
            <FactRows
              rows={[
                {
                  key: "bundle",
                  figure: 9,
                  unit: "packs",
                  title: "Bundle",
                  body: "9 Play Boosters, 30 basic lands (15 traditional foil and 15 non-foil), 1 traditional foil promo card, 2 reference cards, a spindown life counter and a card-storage box.",
                },
                {
                  key: "gift",
                  figure: 10,
                  unit: "packs",
                  title: "Gift Bundle",
                  body: "The same 9 Play Boosters, 30 basic lands, reference cards, spindown and storage box, plus 1 Collector Booster. The promo card is a different one.",
                },
              ]}
            />
            <Prose>
              <ul>
                <li>
                  <strong>Marvel’s Spider-Man:</strong> the Bundle’s promo is Radioactive Spider; the Gift Bundle’s is Gwenom, Remorseless.
                </li>
                <li>
                  <strong>Marvel Super Heroes:</strong> the Bundle’s promo is The Scarlet Witch; the Gift Bundle’s is Daredevil, Man Without Fear.
                </li>
                <li>
                  <strong>The Hobbit:</strong> both boxes also hold seasonal Hobbit lands on top of the 30. The Gift Bundle came out three weeks after the set, on 4 September 2026.
                </li>
              </ul>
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
              , read 22 December 2026. Gift Bundles from before 2024 are the same idea with Draft or Set Boosters, because Play Boosters did not exist yet. Check the listing for the exact contents.
            </p>
          </>
        ),
      },
      {
        id: "set-by-set",
        title: "Is the Gift Bundle worth the extra? Set by set",
        live: true,
        body: (
          <>
            <Prose>
              <p>
                Each set with both boxes in stock at {storesPhrase(r)} today, newest first. When “extra” is lower than the Collector Booster beside it, the Gift Bundle is the
                cheaper way to get both.
              </p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              {rows.length ? (
                <StackTable
                  caption={`The cheapest Bundle and Gift Bundle of each set in ${r.inName} today, and a loose Collector Booster`}
                  head={["Set", "Bundle", "Gift Bundle", "Extra", "Collector Booster alone"]}
                  rows={rows.slice(0, 12).map((x) => ({
                    key: x.code,
                    th: <SetLink r={r} slug={x.slug}>{x.name}</SetLink>,
                    cells: [
                      <Link key="b" href={productHref(r, x.b)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                        {m(x.b.lowestPriceCents!)}
                        <span className="sr-only"> for {x.name} Bundle</span>
                      </Link>,
                      <Link key="g" href={productHref(r, x.p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                        {m(x.p.lowestPriceCents!)}
                        <span className="sr-only"> for {x.name} Gift Bundle</span>
                      </Link>,
                      <span key="x">{x.gap >= 0 ? m(x.gap) : `${m(-x.gap)} less`}</span>,
                      x.c ? <span key="c">{m(x.c.lowestPriceCents!)}</span> : <span key="c" className="text-muted">none open</span>,
                    ],
                  }))}
                />
              ) : (
                <NoneYet>No set has both a Bundle and a Gift Bundle in stock at the stores we compare right now.</NoneYet>
              )}
            </LiveBlock>
            {judged.length > 0 && (
              <Prose>
                <p>
                  {wins.length === judged.length ? (
                    <>In every set we can check today, the extra is less than a loose Collector Booster, so the Gift Bundle is the cheaper way to get both.</>
                  ) : wins.length === 0 ? (
                    <>In none of the sets we can check today is the extra less than a loose Collector Booster: buying the Bundle and the pack separately costs no more.</>
                  ) : (
                    <>
                      The extra is less than a loose Collector Booster in {wins.length} of the {plural(judged.length, "set")} we can check today:{" "}
                      {wins.map((x) => x.name).join(", ")}. In the rest, the Bundle plus a separate pack costs no more.
                    </>
                  )}{" "}
                  Buying two things from two stores means paying for delivery twice, so a small gap can still favour the Gift Bundle.
                </p>
              </Prose>
            )}
          </>
        ),
      },
      {
        id: "cheapest-gift-bundles",
        title: `The cheapest Gift Bundles in ${r.inName} today`,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <CardTable r={r} caption={`The cheapest Magic Gift Bundles in ${r.inName} today`} products={giftProducts.slice(0, 8)} perPack={false} />
            </LiveBlock>
            {n > 0 && (
              <Prose>
                <p>
                  {plural(n, "Gift Bundle")} {n === 1 ? "is" : "are"} open in {r.inName} today. Not every set gets one: Aetherdrift and Lorwyn Eclipsed, for example, have a Bundle on
                  shelves and no Gift Bundle listed.
                </p>
              </Prose>
            )}
            <NextLinks
              links={[
                ...(giftHref ? [{ href: giftHref, label: `Every Gift Bundle in ${r.inName}`, icon: "arrow-right" as const }] : []),
                ...(bundleHref ? [{ href: bundleHref, label: `Every Bundle in ${r.inName}`, icon: "arrow-right" as const }] : []),
              ]}
            />
          </>
        ),
      },
      {
        id: "which-one",
        title: "Which one should you buy?",
        body: (
          <>
            <Decisions
              rows={[
                { when: "It’s a present", then: <>The Gift Bundle, if the extra fits your budget. Whoever opens it gets one premium pack as well as the nine regular ones.</> },
                { when: "You mostly want packs to play with", then: <>The Bundle. The nine Play Boosters are the same in both boxes, so the cheaper one does the job.</> },
                { when: "You only want the Collector Booster", then: <>Buy the loose pack. You’d be paying for nine Play Boosters you don’t need.</> },
                {
                  when: "You want as many packs as you can get",
                  then: (
                    <>
                      Neither: look at a Play Booster box. The <Link href={guideHref(r, "cheapest-way-to-buy-magic-packs")}>cheapest way to buy Magic packs</Link> compares the price
                      per pack.
                    </>
                  ),
                },
              ]}
            />
            <Note>
              Some sets have a named bundle instead, such as Star Trek’s Beam Me Up Bundle (8 Play Boosters and 1 Collector Booster) or the Teenage Mutant Ninja Turtles Pizza Bundle.
              Some stores list those as a “Gift Bundle” too. They have their own contents, so we keep them out of the tables above: read what the listing says is inside.
            </Note>
          </>
        ),
      },
      faqSection([
        {
          q: "What is the difference between a Magic Bundle and a Gift Bundle?",
          a: "A Gift Bundle adds one Collector Booster and has a different foil promo card. Both hold 9 Play Boosters, basic lands, reference cards, a spindown life counter and a storage box.",
        },
        { q: "How many packs are in a Magic Gift Bundle?", a: "Ten in recent sets: 9 Play Boosters and 1 Collector Booster, by Wizards of the Coast’s own contents lists." },
        {
          q: "Is a Gift Bundle worth the extra?",
          a: lead
            ? `Compare the extra with a loose Collector Booster. For ${lead.name} in ${r.inName} today the difference is ${m(Math.abs(lead.gap))}${lead.gap < 0 ? " in the Gift Bundle’s favour" : ""}, and a loose Collector Booster costs ${m(lead.c!.lowestPriceCents!)}.`
            : "Compare the extra with the price of a loose Collector Booster of the same set. If the extra is lower, the Gift Bundle is the cheaper way to get both.",
        },
        { q: "Does every Magic set have a Gift Bundle?", a: "No. Some sets have only the regular Bundle, and some have a specially named bundle instead." },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Gift Bundle", label: "Gift Bundles" },
        links: [
          { href: guideHref(r, "mtg-bundle-prices"), label: "Bundle prices, every set" },
          { href: guideHref(r, "magic-draft-night-vs-play-booster-box"), label: "Draft Night or a booster box?" },
        ],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
