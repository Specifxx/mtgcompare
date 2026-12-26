// Guide: Magic Black Friday 2026 (2026-11-07). The dates, today's cheapest boxes, Bundles and Commander decks in the region as the
// prices to compare a Black Friday price with, and the checks before buying. The deals themselves are /<region>/black-friday and
// /<region>/cyber-monday. No claim about what will be cheaper on the day: we only know what stores ask today. From 1 December the page
// says that it is over and points to the sale in season (sale-seasons.ts): until 26 December it still told readers to get ready for it.
import Link from "next/link";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import { CORE_SALES, salesInSeason } from "@/lib/sale-seasons";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, GuideBody, guideHref, Lede, linesOf, LiveBlock, OnDay, PriceTable, productHref, Prose, storesPhrase, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("magic-black-friday-2026")!;
/** Cyber Monday 2026, the last day the page speaks of the week as ahead or on. */
const LAST_DAY = "2026-11-30";

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const bf = `/${r.region}/black-friday`;
  const cm = `/${r.region}/cyber-monday`;
  const over = data.today > LAST_DAY;
  const sale = salesInSeason(CORE_SALES, data.today)[0] ?? null;
  // The opening's price: the cheapest Play Booster box in stock today.
  const now = data.rows["play-box"]?.[0] ?? null;
  const priceNow = now && (
    <>
      a Magic Play Booster box costs from <strong>{money(now.lowestPriceCents, r.market)}</strong> in {r.inName}
      <OnDay iso={data.checked} />
    </>
  );
  return {
    intro: over ? (
      <Lede>
        Black Friday 2026 is over{priceNow ? <>: {priceNow}, the price to beat in the next sale</> : null}. It was Friday 27 November, and Cyber Monday was 30 November. Below: what boxes,
        Bundles and Commander decks cost now, to check any sale price against.
      </Lede>
    ) : (
      <Lede>
        Black Friday is Friday 27 November 2026. {priceNow ? <>The price to beat: {priceNow}. </> : null}Cyber Monday is Monday 30 November. Before the week starts, it pays to know what Magic
        sealed product costs at {storesPhrase(r)}, so a Black Friday price can be checked against the cheapest store rather than against a sticker.
      </Lede>
    ),
    sections: [
      over
        ? {
            id: "deals",
            title: "Where the deals are now",
            body: (
              <Prose>
                <p>
                  <Link prefetch={false} href={`/${r.region}/deals`}>Today’s Magic deals</Link> lists the sealed product the cheapest store in {r.inName} sells well under the other
                  stores, rebuilt every day.{" "}
                  {sale && (
                    <>
                      The sale in season has its own page: <Link prefetch={false} href={`/${r.region}/${sale.slug}`}>{sale.linkLabel}</Link>.{" "}
                    </>
                  )}
                  The <Link prefetch={false} href={bf}>Black Friday</Link> and <Link prefetch={false} href={cm}>Cyber Monday</Link> pages stay up for next November.
                </p>
              </Prose>
            ),
          }
        : {
            id: "deals",
            title: "Where the Black Friday deals are",
            body: (
              <Prose>
                <p>
                  Our <Link prefetch={false} href={bf}>Magic Black Friday deals</Link> page lists the sealed product the cheapest store in {r.inName} sells well under the other
                  stores today, rebuilt every day through the week, and <Link prefetch={false} href={cm}>Cyber Monday deals</Link> does the same for the Monday. This guide is the
                  reference to read them against.
                </p>
              </Prose>
            ),
          },
      {
        id: "prices",
        title: "The prices to compare with",
        live: true,
        body: (
          <>
            <Prose>
              <p>The cheapest boxes, Bundles and Commander decks in stock at {storesPhrase(r)} right now, cheapest first:</p>
            </Prose>
            <LiveBlock r={r} checked={data.checked}>
              <PriceTable
                r={r}
                caption={`The cheapest Magic sealed product in ${r.inName} today`}
                lines={[
                  ...linesOf(data.rows["play-box"], "Play Booster Box"),
                  ...linesOf(data.rows["collector-box"], "Collector Booster Box"),
                  ...linesOf(data.rows.bundle, "Bundle"),
                  ...linesOf(data.rows.commander, "Commander Deck"),
                ]}
              />
            </LiveBlock>
          </>
        ),
      },
      {
        id: "checks",
        title: "Five checks before you pay",
        body: (
          <Checklist
            items={[
              "Compare with the cheapest store today, not with a struck-through price or the MSRP: a sticker can sit against a price no store charges.",
              "Add the delivery. A box a little cheaper with paid shipping can cost more than one with free shipping over a threshold.",
              "Check it is in stock. A low price on a pre-order or a backorder ships later, or not at all.",
              <>
                Be careful with a box far under every store: it is more often a different product, a foreign-language box or a resealed one. See{" "}
                <Link prefetch={false} href={guideHref(r, "how-to-avoid-resealed-magic-products")}>how to avoid resealed Magic product</Link>.
              </>,
              "Read a code's terms: stores often leave booster boxes and pre-orders out of site-wide codes.",
            ]}
          />
        ),
      },
      faqSection([
        { q: "When is Black Friday 2026?", a: "Friday 27 November 2026. Cyber Monday is Monday 30 November 2026. Many stores start earlier in the week." },
        { q: `Where can I find Magic Black Friday deals in ${r.inName}?`, a: `MTG Compare's Black Friday page lists the sealed product the cheapest store in ${r.inName} sells well under the other stores today, updated every day through Black Friday and Cyber Monday.` },
        { q: "Do these prices include shipping?", a: "No: each is the store's listed price, excluding delivery. Check the store's delivery cost before you buy." },
      ]),
      whereToBuy(r, { tcg: { query: "Magic booster box", label: "Magic booster boxes" }, links: [{ href: bf, label: "Black Friday deals" }, { href: cm, label: "Cyber Monday deals" }] }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
