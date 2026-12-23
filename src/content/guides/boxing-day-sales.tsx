// Guides: "Magic Boxing Day sales" (Australia, the UK, Canada, New Zealand) and "Magic after-Christmas sales" (the US, where nobody shops
// "Boxing Day"), 2026-12-25 (owner: "we need some boxing day guides"). One question the sale pages do not answer: is it worth buying this
// week? Answered from our own daily price history: today's cheapest price against the Black Friday weekend's (lib/black-friday-check.ts),
// product by product. The deals themselves are /<region>/boxing-day. A shop's sale is named only where we read its own page (SHOPS, with
// the day); nothing here says what a price will do next.
import Link from "next/link";
import type { ReactNode } from "react";
import { dayMonthYear, money } from "@/lib/format";
import { isoOfDay } from "@/lib/price-history-days";
import type { Region, RegionInfo } from "@/lib/regions";
import { formatRelease } from "@/lib/release";
import type { BfRow } from "@/lib/black-friday-check";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, Decisions, GuideBody, guideHref, Lede, LiveBlock, NoneYet, ProductTh, Prose, StackTable, whereText, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection } from "./kit-more";

type SaleSlug = "magic-boxing-day-sales-2026" | "magic-after-christmas-sales-2026";
type CardRow = { p: NonNullable<GuideData["cards"]>[number]; bf: BfRow };

const out = (href: string, label: string) => (
  <a href={href} rel="nofollow noopener" target="_blank">
    {label}
  </a>
);

/** Card shops whose own sale page we read on 25 December 2026, with what the sale leaves out. */
const shopsIn = (region: Region): ReactNode[] | undefined => SHOPS()[region];
const SHOPS = (): Partial<Record<Region, ReactNode[]>> => ({
  au: [
    <>
      <strong>EB Games</strong>: a Boxing Day sale with 40% off Magic Marvel Super Heroes. A Collector Booster is A$29.97, a Commander Deck A$84 and the Draft Night box
      A$144. {out("https://www.ebgames.com.au/boxing-day-sale", "EB Games’ sale page")}
    </>,
    <>
      <strong>Good Games</strong>: 26 December to 10 January, in store at the shops taking part. Trading card games are left out of its 10% offer, so do not make the trip
      for Magic boxes.
    </>,
  ],
  uk: [
    <>
      <strong>Magic Madhouse</strong>: a Boxing Day sale page, with free UK delivery from £40.
    </>,
    <>
      <strong>Elemental Cards</strong>: up to 50% off, but on other games’ boxes. We saw no Magic in it.{" "}
      {out("https://elemental.cards/collections/boxing-day-sales", "Elemental Cards’ sale page")}
    </>,
  ],
  ca: [
    <>
      <strong>Face to Face Games</strong>: Boxing Week until noon Eastern on 2 January, up to 50% off select Magic, other card games and sealed product, with free delivery in
      Canada over C$200. {out("https://facetofacegames.com/pages/boxing-week-sale-2026", "Face to Face’s sale page")}
    </>,
    <>
      <strong>Screen Free Games</strong>: ends at 11:59 pm Pacific on 26 December, and is mostly board games.
    </>,
  ],
});

const pct = (then: number, now: number): string => {
  const d = Math.round((now / then - 1) * 100);
  return d === 0 ? "Same" : d < 0 ? `${-d}% less` : `${d}% more`;
};

/** What the count says, in words. */
function verdict(share: number, r: RegionInfo): string {
  if (share >= 0.6) return `Most of it costs no more than it did then, so a buyer in ${r.inName} who missed Black Friday has not missed much.`;
  if (share >= 0.45) return "About half costs no more than it did then, so it depends on the product: look yours up below.";
  return "More than half costs more than it did then, so check a sale sticker against the table below before you pay.";
}

function saleOutline(slug: SaleSlug, r: RegionInfo, data: GuideData): GuideOutline {
  const us = slug === "magic-after-christmas-sales-2026";
  const sale = us ? "after-Christmas" : "Boxing Day";
  const deals = `/${r.region}/boxing-day`;
  const c = data.bf ?? null;
  const by = new Map((data.cards ?? []).map((p) => [p.slug, p]));
  const rows: CardRow[] = (c?.rows ?? []).flatMap((bf) => (by.has(bf.slug) && by.get(bf.slug)!.lowestPriceCents != null ? [{ p: by.get(bf.slug)!, bf }] : []));
  const head = rows[0];
  const day = c ? formatRelease(isoOfDay(c.through)) : "";
  const shops = shopsIn(r.region);
  return {
    answer:
      c && head
        ? [
            `${c.same} of ${c.rows.length} Magic products at ${r.adjective} stores cost no more on `,
            { date: dayMonthYear(isoOfDay(c.through)) },
            // A sentence of its own: the most stocked product may be one that costs more now.
            ` than on Black Friday weekend. ${/^The /.test(head.p.name) ? "" : "The "}${head.p.name} is `,
            { price: money(head.p.lowestPriceCents!, r.market) },
            " now and stood at ",
            { price: money(head.bf.then, r.market) },
            " then.",
          ]
        : undefined,
    intro: (
      <Lede>
        {c ? (
          <>
            Are the {sale} sales worth it for Magic in {r.inName}? We compared each product’s cheapest in-stock price on {day} with its cheapest price over Black Friday
            weekend. Of the {c.rows.length} products at least three sellers have, {c.lower} cost less now, {c.same - c.lower} cost the same and {c.higher} cost more.{" "}
            {verdict(c.same / c.rows.length, r)}
          </>
        ) : (
          <>Are the {sale} sales worth it for Magic in {r.inName}? Compare the price with the cheapest store today, not with the sticker beside it.</>
        )}
      </Lede>
    ),
    sections: [
      {
        id: "prices",
        title: us ? "Today’s prices against Black Friday" : "Boxing Day prices against Black Friday",
        live: true,
        body: (
          <>
            <Prose>
              <p>The most widely stocked booster boxes, Bundles and Commander decks in {r.inName}: the cheapest in-stock price today, and the cheapest we recorded from 27 to 30 November 2026.</p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              {rows.length ? (
                <StackTable
                  caption={`Magic prices in ${r.inName} today and over Black Friday weekend 2026`}
                  head={["Product", "Today", "Black Friday", "Now", "In stock at"]}
                  rows={rows.map(({ p, bf }) => ({
                    key: p.slug,
                    highlight: p.lowestPriceCents! < bf.then,
                    th: <ProductTh r={r} label={p.productType} p={p} />,
                    cells: [
                      <span key="t" className="font-semibold">{money(p.lowestPriceCents!, r.market)}</span>,
                      <span key="b">{money(bf.then, r.market)}</span>,
                      <span key="d">{pct(bf.then, p.lowestPriceCents!)}</span>,
                      <span key="w" className="text-muted">{whereText(p)}</span>,
                    ],
                  }))}
                />
              ) : (
                <NoneYet />
              )}
            </LiveBlock>
            <Prose>
              <p>
                For the products the cheapest store sells well under the other stores today, see <Link prefetch={false} href={deals}>{us ? "after-Christmas" : "Boxing Day"} deals in {r.inName}</Link>,
                rebuilt every day.
              </p>
            </Prose>
          </>
        ),
      },
      ...(shops
        ? [
            {
              id: "shops",
              title: `Which card shops have a Boxing Day sale in ${r.inName}`,
              body: (
                <>
                  <Prose>
                    <p>What the shops’ own pages said when we read them on 25 December 2026. Many shops’ sales leave card games out, so read the terms first.</p>
                  </Prose>
                  <Checklist items={shops} />
                </>
              ),
            },
          ]
        : []),
      {
        id: "buy-or-skip",
        title: "Buy it now or skip it?",
        body: (
          <Decisions
            rows={[
              { when: "It costs less than on Black Friday", then: <>A good reason to buy, if you wanted it anyway. Check the delivery cost and that it ships now.</> },
              { when: "It costs the same", then: <>There is no sale on it, whatever the banner says. Buy it if you want it; there is nothing to hurry for.</> },
              { when: "It costs more", then: <>Skip the banner. Open the product’s page and set an email alert at the price you would pay.</> },
              { when: "You want packs, not one set", then: <>Compare the price per pack across every set on <Link prefetch={false} href={`/${r.region}/cheapest-packs`}>cheapest packs in {r.inName}</Link>.</> },
            ]}
          />
        ),
      },
      {
        id: "checks",
        title: "Four checks before you pay",
        body: (
          <Checklist
            items={[
              "Compare the price with the cheapest store, not with the crossed-out price beside it. A crossed-out price can be one no shop charges.",
              "Add the delivery, and look for a free delivery threshold: two boxes from one shop can beat two cheaper boxes from two.",
              "Read what the sale leaves out. Booster boxes, new sets and pre-orders are the usual exceptions in a site-wide code.",
              <>
                Be careful with a price far under every other store. It is often a foreign-language box, a single pack or a resealed box: see{" "}
                <Link prefetch={false} href={guideHref(r, "how-to-avoid-resealed-magic-products")}>how to avoid resealed product</Link>.
              </>,
            ]}
          />
        ),
      },
      faqSection([
        us
          ? { q: "When do after-Christmas sales start in 2026?", a: "Most US stores start on 26 December, a Saturday in 2026, and run into the first days of January. Each store sets its own dates." }
          : { q: "When is Boxing Day 2026?", a: "Saturday 26 December 2026. Many online shops start on Christmas Eve or Christmas Day and run into the new year; each shop sets its own dates." },
        {
          q: `Is Magic cheaper ${us ? "after Christmas" : "on Boxing Day"} than on Black Friday?`,
          a: c
            ? `In ${r.inName}, ${c.lower} of the ${c.rows.length} products we could compare cost less on ${day} than over Black Friday weekend, ${c.same - c.lower} cost the same and ${c.higher} cost more.`
            : "It depends on the product: compare its cheapest price today with what it cost over Black Friday weekend.",
        },
        { q: "Do these prices include delivery?", a: "No. Each is the store’s own listed price, before delivery, and is never converted from another currency." },
      ]),
      whereToBuy(r, { tcg: { query: "Magic booster box", label: "Magic booster boxes" }, links: [{ href: deals, label: us ? "After-Christmas deals" : "Boxing Day deals" }] }),
    ],
  };
}

const guideModule = (slug: SaleSlug) => {
  const outline = (r: RegionInfo, data: GuideData): GuideOutline => saleOutline(slug, r, data);
  const Body = ({ r, data }: BodyProps) => <GuideBody guide={GUIDE_BY_SLUG.get(slug)!} r={r} outline={outline(r, data)} />;
  return { outline, Body };
};

export const boxingDay = guideModule("magic-boxing-day-sales-2026");
export const afterChristmas = guideModule("magic-after-christmas-sales-2026");
