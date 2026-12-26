// Guide: Magic Jumpstart boxes compared (blog batch, 2026-12-17, owner: "a couple more guides and blog posts on all of our websites").
// Avatar, Marvel Super Heroes and Foundations Jumpstart boxes are each open at dozens of stores, and Jumpstart is the easiest Magic to
// give or to start with, so the question is "which Jumpstart box, and is a box better than packs?". Live rows only; no pack count is
// given for a box, because Jumpstart box sizes differ by release.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { money, plural } from "@/lib/format";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, GuideBody, guideHref, leadOf, Lede, LiveBlock, NextLinks, NoneYet, OnDay, openText, productHref, Prose, StackTable, storesPhrase, theSet, typeHref, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection, SetLink } from "./kit-more";
import { cheapestBySet, priceSpread } from "./more-data";

const GUIDE = GUIDE_BY_SLUG.get("mtg-jumpstart-box-prices")!;

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const boxes = data.byType?.["Jumpstart Booster Box"] ?? [];
  const packs = data.byType?.["Jumpstart Booster Pack"] ?? [];
  const n = data.openByType?.["Jumpstart Booster Box"] ?? boxes.length;
  const { low, now, pre } = leadOf(boxes, data.today);
  const spread = priceSpread(boxes);
  const bySet = cheapestBySet(boxes, 20);
  const pack = new Map(cheapestBySet(packs, 40).map((x) => [x.code, x.p]));
  const widest = [...boxes].sort((a, b) => b.inStockStores - a.inStockStores)[0] ?? null;
  const m = (c: number) => money(c, r.market);
  const href = typeHref(r, "jumpstart-booster-box");
  return {
    intro: (
      <Lede>
        {low && spread ? (
          <>
            Magic Jumpstart boxes{now} start at <strong>{m(low.lowestPriceCents!)}</strong> in {r.inName}
            <OnDay iso={data.checked} />, for{" "}
            <Link href={productHref(r, low)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {low.name}
            </Link>
            , {openText(low, data.today)}. Jumpstart needs no deckbuilding: each pack is a 20-card themed half-deck, and two shuffled together make a deck you can play straight away.{" "}
            {storesPhrase(r)} have {plural(n, "Jumpstart box", "Jumpstart boxes")} open.
            {widest && widest.slug !== low.slug && widest.inStockStores > 1 ? (
              <>
                {" "}
                The easiest to find is {widest.name}, {openText(widest, data.today)}.
              </>
            ) : null}
          </>
        ) : (
          <>Jumpstart is Magic with no deckbuilding: each pack is a 20-card themed half-deck. No Jumpstart box is open at {storesPhrase(r)}<OnDay iso={data.checked} />.</>
        )}
      </Lede>
    ),
    sections: [
      {
        id: "cheapest",
        title: `The cheapest Jumpstart boxes in ${r.inName} today`,
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <CardTable r={r} caption={`The cheapest Magic Jumpstart boxes in ${r.inName} today`} products={boxes.slice(0, 8)} perPack={false} />
            </LiveBlock>
            {href && <NextLinks links={[{ href, label: `Every Jumpstart box in ${r.inName}`, icon: "arrow-right" }]} />}
          </>
        ),
      },
      {
        id: "by-set",
        title: "Each Jumpstart release: box and single pack",
        body: (
          <>
            <Prose>
              <p>
                Newest first: each release&rsquo;s cheapest open box at {storesPhrase(r)} today, and its cheapest single pack where a store sells one. Two packs make one deck,
                so a pair of packs is the cheapest way to try a release.
              </p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              {bySet.length ? (
                <StackTable
                  caption={`The cheapest Jumpstart box and pack of each release in ${r.inName} today`}
                  head={["Release", "Cheapest box", "Single pack", "Stores with the box"]}
                  rows={bySet.map((x) => {
                    const p = pack.get(x.code);
                    return {
                      key: x.code,
                      th: <SetLink r={r} slug={x.slug}>{x.name}</SetLink>,
                      cells: [
                        <Link key="b" href={productHref(r, x.p)} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
                          {m(x.p.lowestPriceCents!)} <span className="sr-only">for {theSet(x.name)} Jumpstart box</span>
                        </Link>,
                        p ? (
                          <Link key="p" href={productHref(r, p)} prefetch={false} className="text-brand underline-offset-2 hover:underline">
                            {m(p.lowestPriceCents!)} <span className="sr-only">for a {x.name} Jumpstart pack</span>
                          </Link>
                        ) : (
                          <span key="p" className="text-muted">none open</span>
                        ),
                        <span key="s">{x.p.inStockStores > 0 ? plural(x.p.inStockStores, "store") : "pre-order or few left"}</span>,
                      ],
                    };
                  })}
                />
              ) : (
                <NoneYet />
              )}
            </LiveBlock>
          </>
        ),
      },
      {
        id: "which",
        title: "Which Jumpstart box to buy",
        body: (
          <Prose>
            <p>
              <strong>Pick the theme first.</strong> A Universes Beyond Jumpstart (Avatar: The Last Airbender, Marvel Super Heroes) suits a fan of that story; Foundations
              Jumpstart is built from Magic&rsquo;s core set and is the plainest way into the regular game. All of them play the same way.
            </p>
            <p>
              <strong>Box or packs?</strong> A box suits a group: open it together and everyone builds decks from the same pile. For one or two players, a few packs cost far
              less and play just as well. Check the box size on the listing before you work out a price per pack: Jumpstart boxes are not all the same size.
            </p>
            <p>
              <strong>As a gift,</strong> two packs or a box are a complete game in themselves. For a first proper deck, a Commander deck or a Starter Kit is the next step:{" "}
              <a href={guideHref(r, "best-magic-product-for-beginners")}>the best Magic product for beginners</a> compares them.
            </p>
          </Prose>
        ),
      },
      {
        id: "before-you-buy",
        title: "Before you buy",
        body: (
          <Checklist
            items={[
              <>Check the name: a Jumpstart box and a Play Booster box of the same release are different products at different prices.</>,
              <>Compare the same box across every store on its page, and add delivery: prices here are before shipping.</>,
              <>A store-made &ldquo;bundle&rdquo; of loose packs is not a sealed Wizards box; MTG Compare leaves those out.</>,
              <>
                Want lands and a storage box too? A set&rsquo;s Bundle has them: <a href={guideHref(r, "mtg-bundle-prices")}>Magic Bundle prices</a>.
              </>,
            ]}
          />
        ),
      },
      faqSection([
        {
          q: `How much is a Magic Jumpstart box in ${r.inName}?`,
          a: low && spread ? `From ${m(low.lowestPriceCents!)}${now} today (${low.name}${pre}) at the stores MTG Compare checks; the middle of ${spread.n} open Jumpstart boxes is ${m(spread.median)}.` : "No Jumpstart box is in stock at the stores we compare right now.",
        },
        { q: "What is in a Magic Jumpstart pack?", a: "A 20-card themed half-deck. Shuffle two Jumpstart packs together and you have a 40-card deck ready to play." },
        { q: "Is Jumpstart good for beginners?", a: "Yes: there is no deckbuilding, so it is the quickest way to start playing. Two packs are enough for one deck." },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Jumpstart booster box", label: "Jumpstart boxes" },
        links: [
          { href: guideHref(r, "best-magic-product-for-beginners"), label: "Best Magic product for beginners" },
          { href: guideHref(r, "magic-sealed-gifts-under-50"), label: "Magic gifts under a budget" },
        ],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
