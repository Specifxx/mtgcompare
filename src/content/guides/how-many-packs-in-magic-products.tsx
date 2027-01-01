// Guide: how many packs are in each Magic sealed product. The usual count of each kind of box (src/content/families.ts: Collector,
// Draft and Set Booster boxes), the Star Trek contents Wizards lists (src/content/star-trek.ts), the box sizes set by set (lib/packs.ts, the figures the price tables divide by), and today's
// cheapest box of each kind in the region with its price per pack where the count is known.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { packsFor } from "@/lib/packs";
import { SETS, type MtgSet } from "@/lib/sets";
import { money } from "@/lib/format";
import { FAMILY, perPackOf } from "../families";
import { STAR_TREK_PRODUCTS, WIZARDS_COLLECTING_STAR_TREK } from "../star-trek";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, leadOf, Lede, linesOf, LiveBlock, Note, OnDay, PriceTable, Prose, StackTable, storesPhrase, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection, SetLink } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("how-many-packs-in-magic-products")!;

export const PACK_ROWS: { product: string; packs: string; note: string }[] = [
  { product: "Play Booster box", packs: "30 or 36", note: "30 from Aetherdrift (February 2025) on, 36 in the sets before it. Play Boosters replaced Draft and Set Boosters in 2024." },
  { product: "Collector Booster box", packs: String(FAMILY["collector-box"].packs), note: "Double Masters 2022 and Commander Masters came in smaller boxes." },
  { product: "Draft Booster box", packs: String(FAMILY["draft-box"].packs), note: "Most sets before Play Boosters; a few special sets had smaller boxes." },
  { product: "Set Booster box", packs: String(FAMILY["set-box"].packs), note: "Most sets before Play Boosters; 24 in March of the Machine: The Aftermath." },
  { product: "Jumpstart Booster box", packs: "24", note: "Foundations Jumpstart, Jumpstart 2022 and the first Jumpstart (2020)." },
  { product: "Bundle", packs: "9", note: "Play Boosters, in a regular Bundle since February 2024. Older ones usually held 8 Set Boosters or 10 Draft Boosters." },
  { product: "Prerelease Pack (Star Trek)", packs: "6", note: "Play Boosters, with a foil rare or mythic rare promo." },
];

/** Wizards' own pages for the cards in each kind of booster and the packs in its box (read 2027-01-01). */
const PLAY_BOOSTER_SOURCE = { label: "What Are Play Boosters?", url: "https://magic.wizards.com/en/news/making-magic/what-are-play-boosters" };
const HOBBIT_SOURCE = { label: "Collecting The Hobbit", url: "https://magic.wizards.com/en/news/feature/collecting-the-hobbit" };
const JUMPSTART_SOURCE = { label: "Collecting Foundations", url: "https://magic.wizards.com/en/news/feature/collecting-foundations" };
export const CARD_COUNT_SOURCES = [PLAY_BOOSTER_SOURCE, HOBBIT_SOURCE, JUMPSTART_SOURCE];

/** Cards you can play with in each booster (tokens and art cards not counted), and the packs in the box it is sold in. */
export const CARDS_PER_PACK: { pack: string; cards: number; boxes: number[] }[] = [
  { pack: "Play Booster", cards: 14, boxes: [30, 36] },
  { pack: "Collector Booster", cards: 15, boxes: [12] },
  { pack: "Draft Booster", cards: 15, boxes: [36] },
  { pack: "Set Booster", cards: 12, boxes: [30] },
  { pack: "Jumpstart Booster", cards: 20, boxes: [24] },
];

/**
 * What a regular Bundle held, era by era (read 2026-12-25). The end of each era is the last set before the next pack; March of the Machine:
 * The Aftermath and Assassin's Creed had packs of their own and are left out. lib/packs.ts still gives older Bundles no number.
 */
export const BUNDLE_ERAS: { sets: string; packs: number; kind: string; source: { label: string; url: string } }[] = [
  { sets: "Murders at Karlov Manor (February 2024) on", packs: 9, kind: "Play Boosters", source: WIZARDS_COLLECTING_STAR_TREK },
  {
    sets: "Innistrad: Midnight Hunt (2021) to The Lost Caverns of Ixalan (2023)",
    packs: 8,
    kind: "Set Boosters",
    source: { label: "Wizards Play Network on Midnight Hunt", url: "https://wpn.wizards.com/en/news/look-inside-innistrad-midnight-hunt-products" },
  },
  {
    sets: "Kaladesh (2016) to Adventures in the Forgotten Realms (2021)",
    packs: 10,
    kind: "Draft Boosters",
    source: { label: "Wizards of the Coast on Forgotten Realms", url: "https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-product-overview-2021-06-29" },
  },
];

/** Wizards' own word on the change from 36 to 30, as reported the day after it was given (read 2026-12-22). */
export const THIRTY_PACK_SOURCE = {
  label: "Star City Games, 27 November 2024",
  url: "https://articles.starcitygames.com/news/aetherdrift-play-booster-boxes-reduced-to-30-packs-magics-publisher-confirms/",
};

/** Every set sold in Play Boosters and out by `today`, newest first, with the counts packsFor() gives the price tables. */
export function playEraSets(today: string): (MtgSet & { playBox: number; collectorBox: number | null; bundle: number | null })[] {
  return SETS.flatMap((set) => {
    const playBox = set.boosters?.includes("play") && set.releaseDate <= today ? packsFor("play-booster-box", set.code) : null;
    return playBox == null ? [] : [{ ...set, playBox, collectorBox: packsFor("collector-booster-box", set.code), bundle: packsFor("bundle", set.code) }];
  });
}

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const sets = playEraSets(data.today);
  // The counts come first; then what the cheapest box of each kind makes a pack cost, only where its count is certain.
  const priced = ([["Play Booster box", "play-box"], ["Collector Booster box", "collector-box"]] as const).flatMap(([label, key]) => {
    const { low, now, pre } = leadOf(data.rows[key] ?? [], data.today);
    const pack = low && perPackOf(low);
    return low?.lowestPriceCents != null && pack != null ? [{ label, now, pre, box: money(low.lowestPriceCents, r.market), pack: money(pack, r.market) }] : [];
  });
  return {
    intro: (
      <Lede>
        An MTG <strong>Play Booster box</strong> holds <strong>30</strong> packs in every set from Aetherdrift (February 2025) on and <strong>36</strong> in
        the sets before it. A <strong>Collector Booster box</strong> holds <strong>{FAMILY["collector-box"].packs}</strong>. A <strong>Bundle</strong> holds{" "}
        <strong>9</strong> Play Boosters since February 2024; older Bundles usually held 8 or 10 packs.{" "}
        {priced.length > 0 ? (
          <>
            In {r.inName}<OnDay iso={data.checked} />,{" "}
            {priced.map((x, i) => (
              <span key={x.label}>
                {i > 0 && " and "}
                the cheapest {x.label}{x.now} is {x.box} (<strong>{x.pack} a pack</strong>{x.pre})
              </span>
            ))}
            .{" "}
            <Link href={`/${r.region}/cheapest-packs`} prefetch={false} className="font-semibold text-brand hover:underline">
              Compare every set by price per pack →
            </Link>
          </>
        ) : (
          <>Here is the count set by set, and what a pack costs in each at {storesPhrase(r)} today.</>
        )}
      </Lede>
    ),
    sections: [
      {
        id: "counts",
        title: "How many packs are in each MTG box?",
        body: (
          <>
            <div className="card my-6 px-4 py-2 sm:px-5 sm:py-3">
              <StackTable
                caption="Packs in each Magic sealed product"
                head={["Product", "Packs", "Note"]}
                rows={PACK_ROWS.map((x) => ({ key: x.product, th: <span className="font-semibold text-ink">{x.product}</span>, cells: [x.packs, <span key="n" className="text-muted">{x.note}</span>] }))}
              />
            </div>
            <p className="text-xs leading-5 text-muted">
              The Star Trek row is from{" "}
              <a href={WIZARDS_COLLECTING_STAR_TREK.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                {WIZARDS_COLLECTING_STAR_TREK.label}
              </a>
              . Prerelease Packs of other sets can differ. From Nauctis (February 2027) on, Wizards calls Play Boosters Booster Packs.
            </p>
          </>
        ),
      },
      {
        id: "bundle",
        title: "How many packs are in a Magic Bundle?",
        body: (
          <>
            <Prose>
              <p>
                A regular Bundle holds <strong>9 Play Boosters</strong> since Murders at Karlov Manor (February 2024). Before that the count and the pack
                changed. These are the main sets; two exceptions are named below:
              </p>
            </Prose>
            <div className="card my-6 px-4 py-2 sm:px-5 sm:py-3">
              <StackTable
                caption="Packs in a Magic Bundle, by when the set came out"
                head={["Sets", "Packs", "Kind"]}
                rows={BUNDLE_ERAS.map((x) => ({ key: x.kind, th: <span className="font-semibold text-ink">{x.sets}</span>, cells: [x.packs, x.kind] }))}
              />
            </div>
            <p className="text-xs leading-5 text-muted">
              Sources:{" "}
              {BUNDLE_ERAS.map((x, i) => (
                <span key={x.kind}>
                  {i > 0 && ", "}
                  <a href={x.source.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                    {x.source.label}
                  </a>
                </span>
              ))}
              . Gift Bundles and special Bundles differ, and so do the Bundles of March of the Machine: The Aftermath and Assassin&rsquo;s Creed: check the listing.{" "}
              <Link href={guideHref(r, "mtg-bundle-prices")} className="font-semibold text-brand hover:underline">
                Today&rsquo;s Bundle prices →
              </Link>
            </p>
          </>
        ),
      },
      {
        id: "by-set",
        title: "Packs in a booster box, set by set",
        body: (
          <>
            <div className="card my-6 px-4 py-2 sm:px-5 sm:py-3">
              <StackTable
                caption="Packs in a Play Booster box, a Collector Booster box and a Bundle, by Magic set"
                head={["Set", "Play box", "Collector box", "Bundle"]}
                rows={sets.map((x) => ({
                  key: x.code,
                  th: (
                    <SetLink r={r} slug={x.slug} linked={(data.sets?.[x.code]?.products ?? 0) > 0}>
                      {x.name}
                    </SetLink>
                  ),
                  cells: [x.playBox, x.collectorBox ?? "—", x.bundle ?? "—"],
                }))}
              />
            </div>
            <p className="text-xs leading-5 text-muted">
              Newest first. Wizards cut the Play Booster box from 36 packs to 30 with Aetherdrift and said 30 would be the norm for future sets (
              <a href={THIRTY_PACK_SOURCE.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                {THIRTY_PACK_SOURCE.label}
              </a>
              ).
            </p>
          </>
        ),
      },
      {
        id: "per-pack",
        title: "What a pack costs today",
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <PriceTable
                r={r}
                caption={`The cheapest booster boxes and Bundles in ${r.inName} today, with the price per pack`}
                lines={[
                  ...linesOf(data.rows["play-box"], "Play Booster Box"),
                  ...linesOf(data.rows["collector-box"], "Collector Booster Box"),
                  ...linesOf(data.rows["draft-box"], "Draft Booster Box"),
                  ...linesOf(data.rows["set-box"], "Set Booster Box"),
                  ...linesOf(data.rows.bundle, "Bundle"),
                ]}
              />
            </LiveBlock>
            <p className="text-xs leading-5 text-muted">
              Per pack is the price divided by the packs, shown only where the count is certain. A Bundle’s extras aren’t priced in.{" "}
              <Link href={`/${r.region}/cheapest-packs`} prefetch={false} className="font-semibold text-brand hover:underline">
                Every set, by price per pack →
              </Link>
            </p>
          </>
        ),
      },
      {
        id: "cards-per-pack",
        title: "How many cards are in a booster box?",
        body: (
          <>
            <div className="card my-6 px-4 py-2 sm:px-5 sm:py-3">
              <StackTable
                caption="Cards in each Magic booster pack and in a full box of them"
                head={["Pack", "Cards a pack", "Packs a box", "Cards a box"]}
                rows={CARDS_PER_PACK.map((x) => ({
                  key: x.pack,
                  th: <span className="font-semibold text-ink">{x.pack}</span>,
                  cells: [x.cards, x.boxes.join(" or "), x.boxes.map((n) => n * x.cards).join(" or ")],
                }))}
              />
            </div>
            <p className="text-xs leading-5 text-muted">
              Cards to play with, without the token or art card; a box topper, where a box has one, is extra. The usual box of each kind: the exceptions are in
              the first table. From Wizards of the Coast:{" "}
              {CARD_COUNT_SOURCES.map((x, i) => (
                <span key={x.url}>
                  {i > 0 && ", "}
                  <a href={x.url} rel="noopener" className="font-medium text-brand underline underline-offset-2">
                    {x.label}
                  </a>
                </span>
              ))}
              .
            </p>
            <Prose>
              <p>For the Star Trek set, Wizards lists these contents:</p>
              <ul>
                {STAR_TREK_PRODUCTS.filter((p) => p.name === "Play Booster" || p.name === "Collector Booster").map((p) => (
                  <li key={p.name}>
                    <strong>{p.name}:</strong> {p.holds}
                  </li>
                ))}
              </ul>
            </Prose>
            <Note>
              Which booster to buy? See <Link href={guideHref(r, "play-booster-vs-collector-booster-vs-bundle")}>Play Booster vs Collector Booster vs Bundle</Link>.
            </Note>
          </>
        ),
      },
      faqSection([
        { q: "How many packs are in an MTG booster box?", a: "A Play Booster box holds 30 packs in every set from Aetherdrift (February 2025) on, and 36 in the Play Booster sets before it, from Murders at Karlov Manor to Innistrad Remastered. Older Draft Booster boxes usually hold 36 and Set Booster boxes 30." },
        { q: "How many packs are in a Collector Booster box?", a: "12 Collector Boosters." },
        { q: "How many packs are in a Magic Bundle?", a: "9 Play Boosters in a regular Bundle since Murders at Karlov Manor (February 2024). Bundles from Innistrad: Midnight Hunt to The Lost Caverns of Ixalan held 8 Set Boosters, and those from Kaladesh to Adventures in the Forgotten Realms 10 Draft Boosters. The Bundles of Assassin's Creed and March of the Machine: The Aftermath are exceptions, and gift and special Bundles differ: check the listing." },
        { q: "How many cards are in an MTG booster box?", a: "420 in a Play Booster box of 30 packs and 504 in one of 36, at 14 cards a pack. A Collector Booster box has 180: 12 packs of 15." },
        { q: "How many packs are in a Jumpstart booster box?", a: "24 in Foundations Jumpstart, with 20 cards in each pack. You shuffle two packs together to make a deck." },
        { q: "Why does my Play Booster box have 30 packs, not 36?", a: "Wizards of the Coast cut the box from 36 packs to 30 with Aetherdrift in February 2025 and said 30 would be the norm for future sets." },
      ]),
      whereToBuy(r, { tcg: { query: "Magic Play Booster Box", label: "Magic booster boxes" } }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
