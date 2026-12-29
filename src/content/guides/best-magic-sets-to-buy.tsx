// Guide: which Magic set to buy (Search Recovery, 2026-11-29). Its search, "best magic sets to buy", rose from nothing to about six
// impressions a day at position 6, answered by the beginners' guide, which is about product kinds, not sets. This answers it with
// the recent sets side by side: each set's cheapest Play Booster box, Collector Booster box and Bundle open today, grouped by the
// kind of set (sets.ts series). It ranks nothing by quality or value and makes no investment claim: "best" depends on what the reader
// wants, and the guide says which kind of set fits which want, then shows today's prices.
import Link from "@/components/Link";
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import { formatRelease, isPreorderSet } from "@/lib/release";
import { SETS, type MtgSet } from "@/lib/sets";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, NoneYet, OnDay, productHref, Prose, StackTable, storesPhrase, whereToBuy, type BodyProps, type GuideOutline, type GuideSection } from "./kit";
import { faqSection, SetLink } from "./kit-more";
import { cheapestBySet } from "./more-data";

const GUIDE = GUIDE_BY_SLUG.get("best-magic-sets-to-buy")!;

/** The kinds of set the guide groups by, in the order a reader is most likely to want them. */
export const GROUPS: readonly { series: string; title: string; who: string }[] = [
  {
    series: "Standard",
    title: "The newest Standard sets",
    who: "For playing at a local store: the newest Standard sets are what prerelease events, drafts and Standard decks use, so their packs get opened most.",
  },
  {
    series: "Universes Beyond",
    title: "Universes Beyond sets",
    who: "For fans of the franchise: these sets put another world on Magic cards, and many buyers collect them for the franchise as much as for play.",
  },
  {
    series: "Masters & Horizons",
    title: "Masters, Remastered and Horizons sets",
    who: "For older formats and reprints: these sets reprint or add cards for Modern, Commander and other formats rather than Standard.",
  },
];

/** Recent sets (out, not pre-orders) of one series, newest first, at most `take`. */
export function recentOf(series: string, now: Date, take = 4): MtgSet[] {
  return SETS.filter((s) => s.series === series && !isPreorderSet(s.code, now)).slice(0, take);
}

export function outline(r: RegionInfo, data: GuideData, now: Date = new Date()): GuideOutline {
  const t = data.byType ?? {};
  const box = new Map(cheapestBySet(t["Play Booster Box"] ?? [], 200).map((x) => [x.code, x.p]));
  const coll = new Map(cheapestBySet(t["Collector Booster Box"] ?? [], 200).map((x) => [x.code, x.p]));
  const bundle = new Map(cheapestBySet(t["Bundle"] ?? [], 200).map((x) => [x.code, x.p]));
  const m = (c: number) => money(c, r.market);
  const cell = (p: ProductCardData | undefined, kind: string, set: string) =>
    p?.lowestPriceCents ? (
      <Link key={kind} href={productHref(r, p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
        {m(p.lowestPriceCents)} <span className="sr-only">: {kind} of {set}</span>
      </Link>
    ) : (
      <span key={kind} className="text-muted">none open</span>
    );
  const row = (s: MtgSet) => ({
    key: s.code,
    th: <SetLink r={r} slug={s.slug}>{s.name}</SetLink>,
    cells: [formatRelease(s.releaseDate), cell(box.get(s.code), "Play Booster box", s.name), cell(coll.get(s.code), "Collector Booster box", s.name), cell(bundle.get(s.code), "Bundle", s.name)],
  });
  const groups = GROUPS.map((g) => ({ ...g, sets: recentOf(g.series, now) })).filter((g) => g.sets.length);
  const recent = groups.flatMap((g) => g.sets);
  const cheapest = recent
    .map((s) => ({ s, p: box.get(s.code) }))
    .filter((x): x is { s: MtgSet; p: ProductCardData } => !!x.p?.lowestPriceCents)
    .sort((a, b) => a.p.lowestPriceCents! - b.p.lowestPriceCents!);
  const newestStd = groups.find((g) => g.series === "Standard")?.sets[0] ?? null;
  const stdBox = newestStd ? box.get(newestStd.code) ?? null : null;
  const groupSections: GuideSection[] = groups.map((g, i) => ({
    id: g.series.toLowerCase().replace(/[^a-z]+/g, "-"),
    title: g.title,
    ...(i === 0 ? { live: true } : {}),
    body: (
      <>
        <Prose>
          <p>{g.who}</p>
        </Prose>
        <LiveBlock r={r} checked={data.checked}>
          <StackTable
            caption={`${g.title}: the cheapest Play Booster box, Collector Booster box and Bundle of each, open in ${r.inName} today`}
            head={["Set", "English release", "Play Booster box", "Collector box", "Bundle"]}
            rows={g.sets.map(row)}
          />
        </LiveBlock>
      </>
    ),
  }));
  return {
    intro: (
      <Lede>
        {cheapest[0] ? (
          <>
            Among the newest Magic sets, the cheapest Play Booster box in {r.inName}
            <OnDay iso={data.checked} /> is{" "}
            <Link href={productHref(r, cheapest[0].p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {cheapest[0].s.name}
            </Link>{" "}
            at <strong>{m(cheapest[0].p.lowestPriceCents!)}</strong>
            {newestStd && stdBox?.lowestPriceCents && newestStd.code !== cheapest[0].s.code ? (
              <>
                ; the newest Standard set, {newestStd.name}, is {m(stdBox.lowestPriceCents)}
              </>
            ) : null}
            .{" "}
          </>
        ) : null}
        There is no single best Magic set to buy: it depends on whether you want to play at a store, collect a franchise or open cards for older formats.
      </Lede>
    ),
    sections: [
      ...groupSections,
      {
        id: "cheapest",
        title: "Recent sets by Play Booster box price today",
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              {cheapest.length ? (
                <StackTable
                  caption={`Recent Magic sets by the cheapest Play Booster box open in ${r.inName} today`}
                  head={["Set", "Kind", "Play Booster box"]}
                  rows={cheapest.map(({ s, p }) => ({ key: s.code, th: <SetLink r={r} slug={s.slug}>{s.name}</SetLink>, cells: [s.series, cell(p, "Play Booster box", s.name)] }))}
                />
              ) : (
                <NoneYet />
              )}
            </LiveBlock>
            <NextLinks links={[{ href: guideHref(r, "best-mtg-booster-boxes-to-buy"), label: "The best booster boxes, by price per pack", icon: "arrow-right" }]} />
          </>
        ),
      },
      {
        id: "which-product",
        title: "Box, Collector box or Bundle?",
        body: (
          <>
            <Prose>
              <p>
                Once you have a set, the product matters as much. A Play Booster box is the most packs for the money and the usual buy for drafting with friends. A
                Collector Booster box holds fewer, dearer packs built around special treatments and foils, so it suits collectors more than players. A Bundle is a gift-sized
                box with a few packs, basic lands and a storage box.
              </p>
              <p>
                New to Magic? A set’s packs are not the easiest start: a Starter Kit or a Commander deck is ready to play out of the box.
              </p>
            </Prose>
            <NextLinks
              links={[
                { href: guideHref(r, "play-booster-vs-collector-booster-vs-bundle"), label: "Play Booster vs Collector Booster vs Bundle", icon: "arrow-right" as const },
                { href: guideHref(r, "best-magic-product-for-beginners"), label: "The best first product for a new player", icon: "arrow-right" as const },
                { href: guideHref(r, "magic-the-gathering-set-timeline"), label: "Every Magic set in release order", icon: "calendar" as const },
                ...(r.region === "us" ? [{ href: guideHref(r, "magic-2026-sets-ranked-by-box-price"), label: "Every 2026 set, ranked by box price", icon: "tag" as const }] : []),
              ]}
            />
          </>
        ),
      },
      faqSection([
        {
          q: "What is the newest Magic set to buy?",
          a: newestStd ? `The newest Standard set out is ${newestStd.name}, released ${formatRelease(newestStd.releaseDate)}.` : "No Standard set in our list is out yet.",
        },
        {
          q: `What is the cheapest recent Magic booster box in ${r.inName}?`,
          a: cheapest[0] ? `${cheapest[0].s.name}: its cheapest Play Booster box is ${m(cheapest[0].p.lowestPriceCents!)} at the stores MTG Compare checks today.` : "None of the recent sets has a Play Booster box open at the stores we check today.",
        },
        { q: "Is an older set a better buy?", a: "Not by itself. An older set’s boxes are often harder to find and priced by what is left, so compare today’s price with a newer set’s before you choose." },
      ]),
      whereToBuy(r),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
