// The four Star Trek posts. Every fact is src/content/star-trek.ts's, with its source; every price is a store's live listing.
import { Fragment } from "react";
import Link from "@/components/Link";
import {
  cheapestPerMarket,
  FAMILY,
  whereText,
  type FamilyKey,
  type MarketCard,
} from "@/content/families";
import {
  longDate,
  PLAYGROUP_STAR_TREK,
  STAR_TREK_CHECKED,
  STAR_TREK_DATES,
  STAR_TREK_MECHANICS,
  STAR_TREK_PRECONS,
  STAR_TREK_PRODUCTS,
  STAR_TREK_TRADEMARK,
  STAR_TREK_TREATMENTS,
  starTrekLine,
  WIZARDS_COLLECTING_STAR_TREK,
  WIZARDS_STAR_TREK,
} from "@/content/star-trek";
import { money, moneyAnywhere } from "@/lib/format";
import { regionOfMarket } from "@/lib/regions";
import type { PostData } from "../data";
import {
  AndList,
  ByMarket,
  Lede,
  MarketsBlock,
  NoFx,
  Note,
  OnDay,
  Prose,
  StackTable,
  UsLink,
  usLowest,
  usPrices,
  type PostOutline,
  type PostSection,
} from "../kit";

const Src = ({ s }: { s: { label: string; url: string } }) => (
  <a href={s.url} rel="noopener">
    {s.label}
  </a>
);

const lineOf = (p: MarketCard) => starTrekLine(p.name)?.name ?? "Star Trek";
const isLine = (names: string[]) => (p: MarketCard) =>
  names.includes(starTrekLine(p.name)?.name ?? "");
const out = (d: PostData) => d.today >= STAR_TREK_DATES.release;

function prices(
  d: PostData,
  title: string,
  keep: (p: MarketCard) => boolean = () => true,
  take = 10,
): PostSection {
  return {
    id: "prices",
    title,
    body: (
      <>
        <MarketsBlock checked={d.checked}>
          <ByMarket cards={d.named} keep={keep} take={take} label={lineOf} />
        </MarketsBlock>
        <NoFx />
      </>
    ),
  };
}

const trademark = (): PostSection => ({
  id: "sources",
  title: "Sources",
  body: (
    <Prose>
      <p>
        <Src s={WIZARDS_STAR_TREK} />; <Src s={WIZARDS_COLLECTING_STAR_TREK} />;{" "}
        <Src s={PLAYGROUP_STAR_TREK} /> for what is marked as reported. Read{" "}
        {longDate(STAR_TREK_CHECKED)}.
      </p>
      <p className="text-xs">{STAR_TREK_TRADEMARK}</p>
    </Prose>
  ),
});

const msrpTable = () => (
  <>
    <StackTable
      caption="Star Trek US MSRP"
      head={["Product", "US MSRP"]}
      rows={STAR_TREK_PRODUCTS.filter((p) => p.msrpUsCents != null).map(
        (p) => ({
          key: p.name,
          th: <span className="font-semibold text-ink">{p.name}</span>,
          cells: [`${money(p.msrpUsCents, "US")} a ${p.each}`],
        }),
      )}
    />
    <p className="mt-2 text-xs leading-5 text-muted">
      Wizards of the Coast’s US list prices, from its Collecting Star Trek
      article. Stores set their own; Wizards sets none for a box of boosters or
      the Prerelease Pack.
    </p>
  </>
);

export const releaseDate = {
  outline(d: PostData): PostOutline {
    const box = usLowest(d.named, "play-box");
    const bundle = usLowest(d.named, "bundle");
    return {
      intro: (
        <Lede>
          Star Trek {out(d) ? "came out" : "comes out"} on{" "}
          <strong>{longDate(STAR_TREK_DATES.release)}</strong> (prerelease from{" "}
          {longDate(STAR_TREK_DATES.prerelease.from)}).{" "}
          {box && (
            <>
              A <UsLink p={box}>Play Booster box</UsLink> costs from{" "}
              <strong>{moneyAnywhere(box.lowestPriceCents, "US")}</strong> in
              the US
              <OnDay iso={d.checked} />
              {out(d) ? "" : ", on pre-order"}
              {bundle && (
                <>
                  , and a <UsLink p={bundle}>Bundle</UsLink> from{" "}
                  <strong>
                    {moneyAnywhere(bundle.lowestPriceCents, "US")}
                  </strong>
                </>
              )}
              .{" "}
            </>
          )}
          It {out(d) ? "reached" : "reaches"} MTG Arena on{" "}
          {longDate(STAR_TREK_DATES.arena)}. Below: every sealed product, what
          it holds, and its price in seven markets.
        </Lede>
      ),
      sections: [
        {
          id: "dates",
          title: "Key dates",
          body: (
            <StackTable
              caption="Star Trek key dates"
              head={["What", "When"]}
              rows={[
                {
                  key: "first",
                  th: (
                    <span className="font-semibold text-ink">First look</span>
                  ),
                  cells: [longDate(STAR_TREK_DATES.firstLook)],
                },
                {
                  key: "pre",
                  th: (
                    <span className="font-semibold text-ink">
                      Prerelease events
                    </span>
                  ),
                  cells: [
                    `${longDate(STAR_TREK_DATES.prerelease.from)} to ${longDate(STAR_TREK_DATES.prerelease.to)}`,
                  ],
                },
                {
                  key: "arena",
                  th: <span className="font-semibold text-ink">MTG Arena</span>,
                  cells: [longDate(STAR_TREK_DATES.arena)],
                },
                {
                  key: "rel",
                  th: <span className="font-semibold text-ink">Release</span>,
                  cells: [longDate(STAR_TREK_DATES.release)],
                },
              ]}
            />
          ),
        },
        {
          id: "products",
          title: "Every product, and what it holds",
          body: (
            <>
              <Prose>
                <ul>
                  {STAR_TREK_PRODUCTS.map((p) => (
                    <li key={p.name}>
                      <strong>{p.name}:</strong> {p.holds}
                    </li>
                  ))}
                </ul>
                <p>Wizards has cancelled the Star Trek Beginner Box.</p>
              </Prose>
              {msrpTable()}
            </>
          ),
        },
        prices(d, "What stores ask today"),
        trademark(),
      ],
    };
  },
};

export const commanderDecks = {
  outline(d: PostData): PostOutline {
    // The standard edition of each deck: a Collector's Edition or a set of all four carries the same names.
    const decks = STAR_TREK_PRECONS.flatMap(({ name }) => {
      const p = cheapestPerMarket(
        d.named,
        "commander",
        (c) => c.name.includes(name) && !/collector/i.test(c.name),
      ).find((x) => x.market === "US")?.p;
      return p ? [{ name, p }] : [];
    }).sort(
      (a, b) => (a.p.lowestPriceCents ?? 0) - (b.p.lowestPriceCents ?? 0),
    );
    return {
      intro: (
        <Lede>
          {decks.length > 0 && (
            <>
              Star Trek’s Commander decks in the US
              <OnDay iso={d.checked} />
              {out(d) ? "" : ", on pre-order"}:{" "}
              <AndList
                items={decks.map(({ name, p }) => (
                  <Fragment key={name}>
                    <UsLink p={p}>{name}</UsLink>{" "}
                    <strong>{moneyAnywhere(p.lowestPriceCents, "US")}</strong>
                  </Fragment>
                ))}
              />
              .{" "}
            </>
          )}
          Each of the four is a ready-to-play 100-card deck, also sold as a
          Collector’s Edition in surge foil. Below: what each deck holds, and
          what has been reported of its colours and theme.
        </Lede>
      ),
      sections: [
        {
          id: "decks",
          title: "The four decks",
          body: (
            <>
              <StackTable
                caption="The four Star Trek Commander decks"
                head={["Deck", "Colours", "Theme"]}
                align="left"
                rows={STAR_TREK_PRECONS.map((p) => ({
                  key: p.name,
                  th: <span className="font-semibold text-ink">{p.name}</span>,
                  cells: [`${p.colours} (${p.identity})`, p.theme],
                }))}
              />
              <Note>
                The deck names are Wizards’. Their colours and themes are as{" "}
                <Src s={PLAYGROUP_STAR_TREK} /> reports them; Wizards had
                published no decklists when we read it.
              </Note>
            </>
          ),
        },
        {
          id: "contents",
          title: "What’s in the box",
          body: (
            <Prose>
              {STAR_TREK_PRODUCTS.filter((p) => /Commander/.test(p.name)).map(
                (p) => (
                  <p key={p.name}>
                    <strong>{p.name}</strong> (US MSRP{" "}
                    {money(p.msrpUsCents, "US")}): {p.holds}
                  </p>
                ),
              )}
            </Prose>
          ),
        },
        prices(
          d,
          "Commander deck prices today",
          isLine(["Commander Deck", "Collector's Edition Commander Deck"]),
          8,
        ),
        trademark(),
      ],
    };
  },
};

export const mechanics = {
  outline(d: PostData): PostOutline {
    return {
      intro: (
        <Lede>
          Assimilate gives you control of a creature, or puts one onto the
          battlefield under your control, with a +1/+1 counter, as a Borg
          artifact creature. You face a dilemma whenever you choose one or more
          modes for a spell or ability. Federation counts the creature types
          among your non-Borg creatures. Spacecraft and station return from Edge
          of Eternities.
        </Lede>
      ),
      sections: [
        {
          id: "mechanics",
          title: "The mechanics, in Wizards’ words",
          body: (
            <Prose>
              {STAR_TREK_MECHANICS.map((m) => (
                <div key={m.name}>
                  <h3>{m.name}</h3>
                  <p>{m.says}</p>
                </div>
              ))}
            </Prose>
          ),
        },
        {
          id: "booster-fun",
          title: "Booster Fun: the special treatments",
          body: (
            <Prose>
              <ul>
                {STAR_TREK_TREATMENTS.map((t) => (
                  <li key={t.name}>
                    <strong>{t.name}:</strong> {t.what}
                  </li>
                ))}
              </ul>
            </Prose>
          ),
        },
        prices(
          d,
          "Boosters in stock today",
          (p) => /booster|bundle/i.test(p.name),
          6,
        ),
        trademark(),
      ],
    };
  },
};

/** What a buyer of the set picks between, in the order the post lists them. */
const BUY_FIRST: readonly FamilyKey[] = [
  "play-box",
  "collector-box",
  "bundle",
  "commander",
  "prerelease",
  "play-pack",
];

/**
 * The cheapest in-stock product of each kind in the US today, each linked to its page: the buy rows above the fold of the
 * where-to-buy post (Job D, the page scorecard of 2026-11-23: position 10, 26 impressions, 0 clicks). Nothing when no kind is
 * in stock; the market tables below say so.
 */
function usCheapest(d: PostData) {
  const us = regionOfMarket("US")!;
  const rows = BUY_FIRST.flatMap((key) => {
    const p = cheapestPerMarket(d.named, key).find((x) => x.market === "US")?.p;
    return p ? [{ key, p }] : [];
  });
  if (!rows.length) return null;
  return (
    <MarketsBlock checked={d.checked} title="Cheapest in the US today">
      <StackTable
        caption="The cheapest Star Trek product of each kind in the US today"
        head={["Product", "From", "In stock at"]}
        rows={rows.map(({ key, p }) => ({
          key,
          th: (
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold text-ink">{FAMILY[key].label}</span>
              <Link
                href={`/${us.region}/p/${p.slug}`}
                prefetch={false}
                className="truncate text-xs font-medium text-brand underline-offset-2 hover:underline"
              >
                {p.name}
              </Link>
            </span>
          ),
          cells: [
            <span key="p" className="font-semibold">
              {money(p.lowestPriceCents, "US")}
            </span>,
            <span key="w" className="text-muted">
              {whereText(p)}
            </span>,
          ],
        }))}
      />
    </MarketsBlock>
  );
}

export const whereToBuyStarTrek = {
  outline(d: PostData): PostOutline {
    const today = usPrices(d.named, BUY_FIRST.slice(0, 4));
    return {
      intro: (
        <Lede>
          {today.length > 0 && (
            <>
              Cheapest Star Trek in the US
              <OnDay iso={d.checked} />
              {out(d) ? "" : ", on pre-order"}: <AndList items={today} />.{" "}
            </>
          )}
          {!out(d) &&
            `The set comes out on ${longDate(STAR_TREK_DATES.release)}. `}
          Below: the cheapest of each product in all seven markets, in their own
          currency, and the US MSRP Wizards set.
        </Lede>
      ),
      lead: usCheapest(d),
      sections: [
        prices(
          d,
          out(d)
            ? "Star Trek in stock, by market"
            : "Star Trek pre-orders, by market",
        ),
        { id: "msrp", title: "The US MSRP", body: msrpTable() },
        {
          id: "tips",
          title: "Before you order",
          body: (
            <Prose>
              <ul>
                {!out(d) && (
                  <li>
                    A pre-order ships when the store receives stock: check its
                    ship date.
                  </li>
                )}
                <li>
                  Check whether a box is a Play Booster or a Collector Booster
                  box: they differ a lot in price.
                </li>
                <li>
                  Prices exclude shipping, and a store abroad adds postage and
                  import charges.
                </li>
              </ul>
            </Prose>
          ),
        },
        trademark(),
      ],
    };
  },
};
