// The two booster-box posts: the cheapest boxes in stock in each market, and the dearest. Built from the stores' live listings.
import Link from "@/components/Link";
import { FAMILY } from "@/content/families";
import { moneyAnywhere, plural } from "@/lib/format";
import { REGION_LIST } from "@/lib/regions";
import type { PostData } from "../data";
import {
  AndList,
  atText,
  ByMarket,
  Lede,
  MarketsBlock,
  NoFx,
  OnDay,
  Prose,
  UsLink,
  type PostOutline,
} from "../kit";

const KINDS = () => (
  <Prose>
    <ul>
      <li>
        <strong>Play Booster box:</strong> the main box of every set since
        Murders at Karlov Manor (2024), of 30 or 36 packs depending on the set.
      </li>
      <li>
        <strong>Collector Booster box:</strong> {FAMILY["collector-box"].packs}{" "}
        Collector Boosters, packs made of foils and special versions of cards.
      </li>
      <li>
        <strong>Draft Booster box</strong> ({FAMILY["draft-box"].packs} packs)
        and <strong>Set Booster box</strong> ({FAMILY["set-box"].packs} packs):
        the boxes of most sets before Play Boosters.
      </li>
    </ul>
  </Prose>
);

export const cheapest = {
  outline(data: PostData): PostOutline {
    // The rows are cheapest first in each market.
    const us = data.boxes.find((c) => c.market === "US");
    const abroad = REGION_LIST.flatMap((r) => {
      const p = data.boxes.find((c) => c.market === r.market);
      return p && r.market !== "US"
        ? [`${moneyAnywhere(p.lowestPriceCents, r.market)} in ${r.inName}`]
        : [];
    });
    return {
      intro: (
        <Lede>
          {us && (
            <>
              The cheapest Magic booster box in stock in the US
              <OnDay iso={data.checked} /> is{" "}
              <UsLink p={us}>{us.name}</UsLink>:{" "}
              <strong>{moneyAnywhere(us.lowestPriceCents, "US")}</strong>,{" "}
              {atText(us)}.{" "}
            </>
          )}
          {abroad.length > 0 && (
            <>
              The cheapest box costs <AndList items={abroad} />.{" "}
            </>
          )}
          Below: the eight cheapest boxes of each market, with the price per
          pack where the pack count is certain.
        </Lede>
      ),
      sections: [
        {
          id: "cheapest",
          title: "The cheapest booster boxes in stock, by market",
          body: (
            <>
              <MarketsBlock checked={data.checked}>
                <ByMarket cards={data.boxes} />
              </MarketsBlock>
              <NoFx />
            </>
          ),
        },
        { id: "kinds", title: "Which kind of box is which", body: KINDS() },
        {
          id: "before-you-buy",
          title: "Before you buy the cheapest",
          body: (
            <Prose>
              <p>
                The cheapest box is often an older set’s, or a Draft or Set
                Booster box. Check the set and the kind of booster, and add
                shipping: our prices exclude it. More in the guide{" "}
                <Link href="/us/guides/play-booster-vs-collector-booster-vs-bundle">
                  Play Booster vs Collector Booster vs Bundle
                </Link>
                .
              </p>
            </Prose>
          ),
        },
      ],
    };
  },
};

export const dearest = {
  outline(data: PostData): PostOutline {
    // One shop's odd price is no answer to "the dearest box": three stores have to have it, where any box has that many.
    const us = data.boxes.filter((c) => c.market === "US");
    const backed = us.filter((c) => c.inStockStores >= 3);
    const [top, next] = backed.length ? backed : us;
    const stores = (p: { inStockStores: number }) =>
      p.inStockStores > 0 ? plural(p.inStockStores, "store") : "TCGplayer";
    return {
      intro: (
        <Lede>
          {top && (
            <>
              The dearest Magic booster box{" "}
              {backed.length ? "several US stores have" : "in the US"} in stock
              <OnDay iso={data.checked} /> costs{" "}
              <strong>{moneyAnywhere(top.lowestPriceCents, "US")}</strong>:{" "}
              <UsLink p={top}>{top.name}</UsLink> ({stores(top)}).{" "}
              {next && (
                <>
                  Next: <UsLink p={next}>{next.name}</UsLink>,{" "}
                  <strong>{moneyAnywhere(next.lowestPriceCents, "US")}</strong>{" "}
                  ({stores(next)}).{" "}
                </>
              )}
            </>
          )}
          Below: the most expensive booster boxes in stock in each of seven
          markets, at each one’s cheapest store price. Most of the top end is
          Collector Booster boxes and boxes of older sets.
        </Lede>
      ),
      sections: [
        {
          id: "dearest",
          title: "The dearest booster boxes in stock, by market",
          body: (
            <>
              <MarketsBlock checked={data.checked}>
                <ByMarket cards={data.boxes} />
              </MarketsBlock>
              <NoFx />
            </>
          ),
        },
        {
          id: "kinds",
          title: "Play, Collector, Draft and Set Booster boxes",
          body: KINDS(),
        },
        {
          id: "cheapest",
          title: "Looking for the cheapest instead?",
          body: (
            <Prose>
              <p>
                See{" "}
                <Link href="/blog/cheapest-magic-booster-boxes">
                  the cheapest Magic booster boxes in stock
                </Link>
                , or the price per pack of every set on the{" "}
                <Link href="/us/cheapest-packs">cheapest packs</Link> page.
              </p>
            </Prose>
          ),
        },
      ],
    };
  },
};
