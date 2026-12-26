// Guide: old Magic Draft Booster boxes (blog batch, 2026-12-17, owner: "a couple more guides and blog posts on all of our websites").
// Guilds of Ravnica, War of the Spark and other Draft Booster boxes sit in this week's most-clicked products (data/demand.json), and
// the question behind those clicks is "which out-of-print box is still a fair buy?". The page answers it with each set's cheapest
// open Draft Booster box and its price per pack (lib/packs.ts: 36 in most sets, and no number for the few smaller boxes). No value claims.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { money, plural } from "@/lib/format";
import { perPackCents } from "@/lib/packs";
import { whereText } from "../families";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, GuideBody, guideHref, Lede, LiveBlock, NextLinks, NoneYet, OnDay, productHref, Prose, StackTable, storesPhrase, theSet, typeHref, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection, packsOfCard, SetLink } from "./kit-more";
import { cheapestBySet, priceSpread } from "./more-data";

const GUIDE = GUIDE_BY_SLUG.get("mtg-draft-booster-box-prices")!;

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const boxes = data.byType?.["Draft Booster Box"] ?? [];
  const play = data.byType?.["Play Booster Box"] ?? [];
  const n = data.openByType?.["Draft Booster Box"] ?? boxes.length;
  const low = boxes[0] ?? null;
  const spread = priceSpread(boxes);
  const bySet = cheapestBySet(boxes, 40);
  const playLow = play[0] ?? null;
  const m = (c: number) => money(c, r.market);
  const per = (p: (typeof boxes)[number]) => {
    const pp = perPackCents(p.lowestPriceCents, packsOfCard(p));
    return pp == null ? null : m(pp);
  };
  const href = typeHref(r, "draft-booster-box");
  return {
    intro: (
      <Lede>
        {low && spread ? (
          <>
            Magic Draft Booster boxes start at <strong>{m(low.lowestPriceCents!)}</strong>
            {per(low) ? ` (${per(low)} a pack)` : ""} in {r.inName}
            <OnDay iso={data.checked} />, for{" "}
            <Link href={productHref(r, low)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {low.name}
            </Link>
            ; the middle of the {spread.n} we read is {m(spread.median)}. Until 2024 this was a set&rsquo;s main booster box, 36 packs in most sets; {storesPhrase(r)} still have{" "}
            {plural(n, "Draft Booster box", "Draft Booster boxes")} open.
          </>
        ) : (
          <>Before 2024, a Magic set&rsquo;s main booster box was a Draft Booster box of 36 packs. None is open at {storesPhrase(r)}<OnDay iso={data.checked} />.</>
        )}
      </Lede>
    ),
    sections: [
      {
        id: "cheapest",
        title: `The cheapest Draft Booster boxes in ${r.inName} today`,
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <CardTable r={r} caption={`The cheapest Magic Draft Booster boxes in ${r.inName} today`} products={boxes.slice(0, 10)} />
            </LiveBlock>
            {href && <NextLinks links={[{ href, label: `Every Draft Booster box in ${r.inName}`, icon: "arrow-right" }]} />}
          </>
        ),
      },
      {
        id: "by-set",
        title: "Every set's cheapest Draft Booster box, newest first",
        body: (
          <>
            <Prose>
              <p>
                One row per set, newest first: the cheapest open box at {storesPhrase(r)} today and what that works out to per pack. Older sets are rarer and usually
                dearer; the sets near the end of the Draft Booster era often cost less a pack than a new Play Booster box.
              </p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              {bySet.length ? (
                <StackTable
                  caption={`The cheapest Draft Booster box of each set in ${r.inName} today, and its price per pack`}
                  head={["Set", "Cheapest box", "Per pack", "In stock at"]}
                  rows={bySet.map((x) => ({
                    key: x.code,
                    th: <SetLink r={r} slug={x.slug}>{x.name}</SetLink>,
                    cells: [
                      <Link key="p" href={productHref(r, x.p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                        {m(x.p.lowestPriceCents!)} <span className="sr-only">for {theSet(x.name)} Draft Booster box</span>
                      </Link>,
                      <span key="pp">{per(x.p) ?? "—"}</span>,
                      <span key="s">{whereText(x.p)}</span>,
                    ],
                  }))}
                />
              ) : (
                <NoneYet />
              )}
            </LiveBlock>
          </>
        ),
      },
      {
        id: "draft-vs-play",
        title: "Draft Booster box or a new Play Booster box?",
        body: (
          <Prose>
            <p>
              A Play Booster box holds 30 or 36 packs of a current set and is the one Wizards prints today.
              {playLow ? (
                <>
                  {" "}
                  The cheapest open in {r.inName} today is{" "}
                  <Link href={productHref(r, playLow)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                    {playLow.name}
                  </Link>{" "}
                  at {m(playLow.lowestPriceCents!)}.
                </>
              ) : null}{" "}
              A Draft Booster box is the better pick when you want a particular older set: to draft it with friends, to chase its cards, or to keep a sealed box of a set you
              played. For opening packs at the lowest cost, compare its per-pack price above with a current box before you pay an out-of-print price.
            </p>
            <p>
              Draft Boosters were made for drafting: 15 cards with one rare or mythic rare. Set Boosters and Collector Boosters, sold alongside them from 2019, are
              different products; <a href={guideHref(r, "magic-sealed-products-explained")}>Magic sealed products explained</a> covers each.
            </p>
          </Prose>
        ),
      },
      {
        id: "before-you-buy",
        title: "Before you buy an out-of-print box",
        body: (
          <Checklist
            items={[
              <>Check the box is factory sealed: Wizards&rsquo; shrink wrap, the logos on the wrap, no loose or re-glued flaps.</>,
              <>Check how many stores have it on its page: one store alone sets its own price, and that may be its last box.</>,
              <>Mind the language: an English box and a Japanese or other-language box are different products, at different prices.</>,
              <>Add delivery: prices here are before shipping, and an out-of-print box is worth insuring.</>,
              <>
                Read <a href={guideHref(r, "how-to-avoid-resealed-magic-products")}>how to avoid resealed Magic products</a> before you pay a premium.
              </>,
            ]}
          />
        ),
      },
      faqSection([
        {
          q: `How much is an old Magic Draft Booster box in ${r.inName}?`,
          a: low && spread ? `From ${m(low.lowestPriceCents!)} today (${low.name}) at the stores MTG Compare checks; the middle of ${spread.n} open boxes is ${m(spread.median)}.` : "No Draft Booster box is in stock at the stores we compare right now.",
        },
        { q: "How many packs are in a Draft Booster box?", a: "36 packs in most sets, each of 15 cards with one rare or mythic rare. A few special sets, such as Commander Legends and Ultimate Masters, came in smaller boxes: check the listing." },
        { q: "Does Wizards still print Draft Boosters?", a: "No. Play Boosters replaced Draft and Set Boosters from Murders at Karlov Manor in 2024, so every Draft Booster box a store lists is old stock." },
        { q: "Is an old Draft Booster box cheaper per pack than a new box?", a: "Some are: compare the per-pack price in the table with a current Play Booster box. The oldest and most wanted sets cost much more." },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Draft Booster Box", label: "Draft Booster boxes" },
        links: [
          { href: guideHref(r, "guilds-of-ravnica-mtg-sealed-prices"), label: "Guilds of Ravnica sealed prices" },
          { href: guideHref(r, "mtg-booster-box-prices"), label: "Booster box prices" },
        ],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
