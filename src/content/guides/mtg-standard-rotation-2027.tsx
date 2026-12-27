// Guide: the Standard rotation of early 2027 (daily idea of 27 December 2026, picked by the owner). Players search which sets leave and
// when; the page answers that and shows today's cheapest box of each leaving set. It makes NO claim about what a price will do.
//
// Facts, all Wizards of the Coast's, read 27 December 2026:
//   • "Banned and Restricted Announcement – October 12, 2026": the seven sets that leave (named there one by one), that the release of
//     Nauctis: The Sunken Realm triggers it, and that it was held back half a year so rotation lines up with the calendar year.
//   • "Collecting Nauctis: The Sunken Realm": prerelease events 29 January to 4 February, MTG Arena 2 February, tabletop 5 February 2027.
// Neither gives rotation one day of its own, so the page gives the set's dates and says so.
import Link from "@/components/Link";
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import { formatRelease } from "@/lib/release";
import { SET_BY_CODE } from "@/lib/sets";
import { WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { atText, Checklist, GuideBody, guideHref, Lede, LiveBlock, NextLinks, OnDay, productHref, Prose, StackTable, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection, SetLink } from "./kit-more";
import { ROTATING_CODES } from "./rotation";

const GUIDE = GUIDE_BY_SLUG.get("mtg-standard-rotation-2027")!;

export const NAUCTIS_TABLETOP = "2027-02-05";
const WIZARDS_ROTATION = {
  label: "Wizards of the Coast’s 12 October 2026 announcement",
  url: "https://magic.wizards.com/en/news/announcements/banned-and-restricted-october-12-2026",
};

/** The booster boxes a set was sold in, besides the Collector one. The 2023 sets had Draft and Set Boosters, the later ones Play. */
const BOXES = ["Play Booster Box", "Draft Booster Box", "Set Booster Box"];

const cheapestOf = (rows: readonly ProductCardData[], code: string, types: readonly string[]): ProductCardData | null =>
  rows
    .filter((p) => p.setCode === code && types.includes(p.productType) && (p.lowestPriceCents ?? 0) > 0)
    .sort((a, b) => a.lowestPriceCents! - b.lowestPriceCents!)[0] ?? null;

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const done = data.today >= NAUCTIS_TABLETOP;
  const rows = data.byType?.leaving ?? [];
  const sets = ROTATING_CODES.map((c) => SET_BY_CODE.get(c)!);
  const m = (p: ProductCardData) => money(p.lowestPriceCents!, r.market);
  const cell = (p: ProductCardData | null, what: string, kind = false) =>
    p ? (
      <span key={what} className="inline-flex flex-col">
        <Link href={productHref(r, p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
          {m(p)}
          <span className="sr-only">: {what}</span>
        </Link>
        {kind ? <span className="text-xs text-muted">{p.productType.replace(" Box", " box")}</span> : null}
      </span>
    ) : (
      <span key={what} className="text-muted">
        none in stock
      </span>
    );
  const boxes = sets.map((s) => ({ s, p: cheapestOf(rows, s.code, BOXES) }));
  const low = boxes.filter((x): x is { s: (typeof sets)[number]; p: ProductCardData } => !!x.p).sort((a, b) => a.p.lowestPriceCents! - b.p.lowestPriceCents!)[0] ?? null;
  return {
    intro: (
      <Lede>
        Seven sets {done ? "left" : "leave"} Standard with Nauctis, out <strong>5 February 2027</strong>.{" "}
        {low ? (
          <>
            The cheapest box of one in {r.inName}
            <OnDay iso={data.checked} /> is{" "}
            <Link href={productHref(r, low.p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {low.s.name}
            </Link>{" "}
            at <strong>{m(low.p)}</strong>, {atText(low.p)}.{" "}
          </>
        ) : null}
        They are Wilds of Eldraine, The Lost Caverns of Ixalan, Murders at Karlov Manor, Outlaws of Thunder Junction, The Big Score, Bloomburrow and Duskmourn: House of
        Horror.
      </Lede>
    ),
    sections: [
      {
        id: "sets",
        title: "The sets that leave, and what a box costs today",
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <StackTable
                caption={`Magic sets leaving Standard in early 2027, and the cheapest booster box, Collector Booster box and Bundle of each in ${r.inName} today`}
                head={["Set", "Released", "Booster box", "Collector box", "Bundle"]}
                rows={boxes.map(({ s, p }) => ({
                  key: s.code,
                  th: <SetLink r={r} slug={s.slug}>{s.name}</SetLink>,
                  cells: [
                    formatRelease(s.releaseDate),
                    cell(p, `cheapest booster box of ${s.name}`, true),
                    cell(cheapestOf(rows, s.code, ["Collector Booster Box"]), `Collector Booster box of ${s.name}`),
                    cell(cheapestOf(rows, s.code, ["Bundle"]), `Bundle of ${s.name}`),
                  ],
                }))}
              />
            </LiveBlock>
            <Prose>
              <p>
                The seventh, The Big Score, has no row because it had no box of its own: its cards came inside Outlaws of Thunder Junction boosters. The two 2023 sets were sold
                as Draft and Set Boosters; Play Boosters began with Murders at Karlov Manor.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "when",
        title: "When does Standard rotate?",
        body: (
          <Prose>
            <p>
              With the first Standard set of 2027, Nauctis: The Sunken Realm. <a href={WIZARDS_ROTATION.url}>{WIZARDS_ROTATION.label}</a> says that its release triggers the
              rotation. It moved rotation back half a year so that it lines up with the calendar year, which is why seven sets go at once.
            </p>
            <p>
              The set’s own dates, from <a href={WIZARDS_COLLECTING_NAUCTIS.url}>{WIZARDS_COLLECTING_NAUCTIS.label}</a>: prerelease events run from 29 January to 4 February
              2027, it reaches MTG Arena on 2 February, and it is out in stores on 5 February. Neither article gives rotation a single day of its own, so if you have a
              Standard event in that week, ask the organiser which sets it allows.
            </p>
          </Prose>
        ),
      },
      {
        id: "still-legal",
        title: "Where the cards can still be played",
        body: (
          <Prose>
            <p>
              Leaving Standard does not end a card’s life. Cards from these seven sets stay legal in Pioneer, Modern, Legacy, Vintage and Commander, except for any card banned in
              that format. A box is still fine to draft with friends: nothing about rotation changes a draft at home.
            </p>
          </Prose>
        ),
      },
      {
        id: "should-you-buy",
        title: done ? "Buying a box of a set that has left" : "Should you buy a box before then?",
        body: (
          <>
            <Checklist
              items={[
                <>
                  <strong>For new Standard decks:</strong> buy a newer set. Everything from Foundations (November 2024) on stays legal after Nauctis.
                </>,
                <>
                  <strong>For Commander or drafts at home:</strong> rotation does not matter, so buy the set you like at the price you like.
                </>,
                <>
                  <strong>For the price alone:</strong> we do not know what these boxes will cost after rotation, and this page does not guess. Set a price alert on the box you
                  want and we email you if a store goes below your price.
                </>,
              ]}
            />
            <NextLinks
              links={[
                { href: guideHref(r, "best-magic-sets-to-buy"), label: "The newest sets side by side", icon: "arrow-right" },
                { href: guideHref(r, "nauctis-mtg-which-product-to-buy"), label: "Nauctis: which product to buy", icon: "arrow-right" },
                { href: guideHref(r, "mtg-booster-box-prices"), label: "Booster box prices, set by set", icon: "tag" },
              ]}
            />
          </>
        ),
      },
      faqSection([
        {
          q: "Which sets leave Standard in 2027?",
          a: "Wilds of Eldraine, The Lost Caverns of Ixalan, Murders at Karlov Manor, Outlaws of Thunder Junction, The Big Score, Bloomburrow and Duskmourn: House of Horror.",
        },
        { q: "Does Foundations rotate out?", a: "No. Foundations is not one of the seven sets Wizards of the Coast named for this rotation." },
        {
          q: "What is the date of the 2027 Standard rotation?",
          a: "It comes with Nauctis: The Sunken Realm. Its prerelease events start on 29 January 2027, it is on MTG Arena from 2 February and in stores on 5 February.",
        },
        { q: "Can I still play the cards in Commander?", a: "Yes. Rotation only changes Standard. The cards stay legal in Commander, Pioneer and Modern unless one is banned there." },
      ]),
      whereToBuy(r),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
