// Guide: Best MTG Booster Boxes to Buy Right Now (2026-12-23): the booster boxes several of the country's stores have in stock, ranked by
// today's price per pack (ranked.ts has the rules), and a pick for each reason people buy one. Play and Collector Booster boxes are ranked
// apart, because their packs are not the same thing. The lists are redone from the prices at every read; the words around them are ours.
// Its neighbours: "MTG booster box prices" is the price list of every set, "Best Magic sets to buy" helps to choose a set.
//
// No JSX runs when this module loads (kit.tsx): everything here is a function.
import { Fragment, type ReactNode } from "react";
import Link from "@/components/Link";
import { bestAnswer } from "@/lib/answer-lines";
import { money, pctOf, plural } from "@/lib/format";
import { thumb } from "@/lib/images";
import type { RegionInfo } from "@/lib/regions";
import { formatRelease } from "@/lib/release";
import { SET_BY_CODE } from "@/lib/sets";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, Decisions, GuideBody, guideHref, Lede, LiveBlock, NextLinks, Note, productHref, Prose, StackTable, typeHref, whereText, whereToBuy, type BodyProps, type GuideOutline, type GuideSection } from "./kit";
import { faqSection, type Faq } from "./kit-more";
import { bestFact, dearest, FEW_STORES, isBeyond, MIN_STORES, newestOf, offTypical, rankedPlan, sellerOf, SMALL_PACKS, TOLD, TOP, TOP_COLLECTOR, type RankedPick, type RankedPlan, type RankedRow } from "./ranked";

const GUIDE = GUIDE_BY_SLUG.get("best-mtg-booster-boxes-to-buy")!;
const LINK = "font-semibold text-brand underline-offset-2 hover:underline";

/** What every piece reads: the country, the page's data and today's plan. */
interface Ctx {
  r: RegionInfo;
  data: GuideData;
  plan: RankedPlan;
}

const m = (r: RegionInfo, cents: number) => money(cents, r.market);
const each = (r: RegionInfo, x: RankedRow) => m(r, Math.round(x.each));
/** A card's TCGplayer market price, in US dollars everywhere. */
const usd = (r: RegionInfo, cents: number) => `${r.market === "US" ? "$" : "US$"}${Math.round(cents / 100).toLocaleString("en-US")}`;
const and = (items: readonly string[]): string => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
/** "5 or more Australian stores". */
const nStores = (r: RegionInfo, need: number) => `${need} or more ${r.adjective} stores`;

/** "$95.00", or TCGplayer's price when it is the lowest, with the lowest store price beside it. No store is named (owner, 2026-12-30). */
function priceAt({ r, data }: Ctx, x: RankedRow): string {
  const { store, tcgplayer } = sellerOf(x, data, r.market);
  const lowest = `${m(r, x.cents)}${tcgplayer ? " on TCGplayer" : ""}`;
  return tcgplayer && store ? `${lowest}, ${m(r, store.cents)} at a store` : lowest;
}

/** "The first 5 on today’s list cost $95.00 to $104.99 in the US." */
function firstCost(r: RegionInfo, rows: readonly RankedRow[], what: string): string {
  const cents = rows.map((x) => x.cents);
  const [low, high] = [Math.min(...cents), Math.max(...cents)];
  if (cents.length === 1) return `The one ${what} on today’s list costs ${m(r, low)} in ${r.inName}.`;
  return `The first ${cents.length} ${what}es on today’s list cost ${m(r, low)}${high > low ? ` to ${m(r, high)}` : " each"} in ${r.inName}.`;
}

function Photo({ p, className }: { p: RankedRow["p"]; className: string }) {
  const img = thumb(p.imageUrl, 200);
  if (!img) return null;
  return (
    <span aria-hidden="true" className={`plate relative shrink-0 ${className}`}>
      <img src={img} alt={p.name} width={192} height={192} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-1 mix-blend-multiply" />
    </span>
  );
}

// ─── The picks ─────────────────────────────────────────────────────────────────

const pickTitle = ({ key, x }: RankedPick): string =>
  ({
    best: "Best overall",
    other: isBeyond(x.set) ? "From Universes Beyond" : "From Magic’s own worlds",
    newest: "Newest set",
    collector: "Best Collector Booster box",
    older: "From an older set",
    under: "Furthest under its typical price",
    preorder: "Next set, on pre-order",
  })[key];

/** This far over its own typical price, a pick says so: nobody should pay it without knowing the box has been cheaper. */
const DEARER_PCT = 10;

/** Why a box is picked, that it is the newest set as well, and whether it has been cheaper this month. */
function why(ctx: Ctx, pick: RankedPick): string {
  const { r, data, plan } = ctx;
  const { key, x } = pick;
  const typical = data.typical?.[x.p.slug];
  const over = key === "preorder" ? null : pctOf(x.cents, typical);
  return [
    reason(ctx, pick),
    (key === "best" || key === "other") && newestOf(plan.play.rows) === x && `It is also the newest set here, out since ${formatRelease(x.set.releaseDate)}.`,
    typical && over != null && over >= DEARER_PCT && `It has been cheaper lately: its 30-day typical price here is ${m(r, typical)}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The number or the date that puts a box in its place. */
function reason({ r, data, plan }: Ctx, { key, x }: RankedPick): string {
  const [first, second] = plan.play.rows;
  const out = formatRelease(x.set.releaseDate);
  switch (key) {
    case "best": {
      const tie = second && Math.round(second.each) === Math.round(x.each) && second.p.inStockStores < x.p.inStockStores ? ` ${second.set.name} costs the same per pack, but fewer stores have it.` : "";
      return `The lowest price per pack of the ${plan.play.rows.length} Play Booster boxes that ${nStores(r, plan.play.need)} have in stock.${tie}`;
    }
    case "other": {
      const price = Math.round(first.each) === Math.round(x.each) ? `The same price per pack as ${first.set.name}` : `${each(r, x)} a pack against ${each(r, first)} for ${first.set.name}`;
      return `${isBeyond(x.set) ? "Another world on Magic cards" : "A set from Magic’s own story, not a film, show or comic"}. ${price}, in stock at ${plural(x.p.inStockStores, "store")}.`;
    }
    case "newest":
      return `The newest set you can buy in a Play Booster box here, out since ${out}.`;
    case "collector":
      return `The lowest price per pack of the ${plan.collector.rows.length} Collector Booster boxes that ${nStores(r, plan.collector.need)} have in stock. ${x.packs} packs, with more foils and special versions in each than a Play Booster has.`;
    case "older":
      return `${x.packs} Draft Boosters, the packs Play Boosters replaced in February 2024. ${
        plan.draft.rows.length > 1 ? `The lowest price per pack of the ${plan.draft.rows.length} older boxes that` : "The only older box that"
      } ${nStores(r, plan.draft.need)} have in stock. The set came out on ${out}.`;
    case "under": {
      const typical = data.typical?.[x.p.slug] ?? 0;
      return `${Math.abs(pctOf(x.cents, typical) ?? 0)}% under its own 30-day typical price here, ${m(r, typical)}.`;
    }
    case "preorder":
      return `Out ${out}. ${plural(x.p.inStockStores, `${r.adjective} store`)} ${x.p.inStockStores === 1 ? "is" : "are"} taking orders today.`;
  }
}

function PickList({ ctx }: { ctx: Ctx }) {
  const { r, plan } = ctx;
  return (
    <ol role="list" className="-my-4 divide-y divide-line sm:-my-5">
      {plan.picks.map((k) => (
        <li key={k.key} data-pick={k.key} className="flex gap-4 py-5 sm:gap-5 sm:py-6">
          <Photo p={k.x.p} className="h-20 w-20 sm:h-28 sm:w-28" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted">{pickTitle(k)}</p>
            <h3 className="font-display text-lg font-bold leading-snug text-ink sm:text-xl">
              <Link href={productHref(r, k.x.p)} prefetch={false} className="hover:text-brand hover:underline">
                {k.x.p.name}
              </Link>
            </h3>
            <p className="tabular mt-1 text-[15px] font-semibold leading-6 text-ink">
              {priceAt(ctx, k.x)} <span className="whitespace-nowrap font-normal text-muted">({each(r, k.x)} a pack)</span>
            </p>
            <p className="mt-1 text-[15px] leading-6 text-muted">{why(ctx, k)}</p>
            <Link href={productHref(r, k.x.p)} prefetch={false} className={`mt-1 inline-flex min-h-11 items-center text-[15px] ${LINK}`}>
              {k.x.p.inStockStores > 1 ? `Compare ${plural(k.x.p.inStockStores, "store")}` : "See the store’s price"}
            </Link>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ─── The tables ────────────────────────────────────────────────────────────────

/** A row's header: its place, its photo, its name and what is in it. */
function RowTh({ r, x, place, sub }: { r: RegionInfo; x: RankedRow; place?: number; sub: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {place != null && <span className="tabular w-5 shrink-0 text-right text-[15px] font-semibold text-muted">{place}</span>}
      <Photo p={x.p} className="h-12 w-12" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <Link href={productHref(r, x.p)} prefetch={false} className="font-semibold text-ink hover:text-brand hover:underline">
          {x.p.name}
        </Link>
        <span className="text-xs text-muted">{sub}</span>
      </span>
    </span>
  );
}

function RankTable({ r, rows, caption, head, type }: { r: RegionInfo; rows: readonly RankedRow[]; caption: string; head: string; type: string }) {
  return (
    <StackTable
      caption={caption}
      head={[head, "Price", "Per pack", "In stock at"]}
      rows={rows.map((x, i) => ({
        key: x.p.slug,
        type,
        th: (
          <RowTh
            r={r}
            x={x}
            place={i + 1}
            sub={
              <>
                {x.packs} packs ·{" "}
                <Link href={`/${r.region}/sets/${x.set.slug}`} prefetch={false} className="hover:text-brand hover:underline">
                  {x.set.name}
                </Link>
                , {formatRelease(x.set.releaseDate)}
              </>
            }
          />
        ),
        cells: [
          <span key="p" className="font-semibold">
            {m(r, x.cents)}
          </span>,
          <span key="e">{each(r, x)}</span>,
          <span key="w" className="text-muted">
            {whereText(x.p)}
          </span>,
        ],
      }))}
    />
  );
}

function OffTable({ ctx }: { ctx: Ctx }) {
  const { r, data, plan } = ctx;
  return (
    <StackTable
      caption={`Booster boxes priced away from their 30-day typical price in ${r.inName} today`}
      head={["Booster box", "Today", "30-day typical", "Difference"]}
      rows={offTypical(plan, data).map((o) => ({
        key: o.x.p.slug,
        th: <RowTh r={r} x={o.x} sub={`In stock at ${plural(o.x.p.inStockStores, "store")}`} />,
        cells: [
          <span key="p" className="font-semibold">
            {m(r, o.x.cents)}
          </span>,
          <span key="t">{m(r, o.typical)}</span>,
          <span key="d" className={o.pct < 0 ? "font-semibold text-open" : ""}>
            {Math.abs(o.pct)}% {o.pct < 0 ? "under" : "over"}
          </span>,
        ],
      }))}
    />
  );
}

// ─── The sections ──────────────────────────────────────────────────────────────

/** One of the first five in full sentences: where it is cheapest, how that compares, when the set came out and its dearest cards. */
function told(ctx: Ctx, x: RankedRow): string {
  const { r, data } = ctx;
  // A shop whose own name ends in a full stop ("Geek & Co.") ends the sentence with it.
  const lines = [`${priceAt(ctx, x).replace(/\.$/, "")}. That is ${each(r, x)} for each of its ${x.packs} packs, and ${plural(x.p.inStockStores, `${r.adjective} store`)} ${x.p.inStockStores === 1 ? "has" : "have"} it in stock.`];
  const typical = data.typical?.[x.p.slug];
  const off = pctOf(x.cents, typical);
  if (typical && off != null) lines.push(`Its 30-day typical price here is ${m(r, typical)}${off ? `, so today is ${Math.abs(off)}% ${off < 0 ? "under" : "over"} it` : ""}.`);
  const cards = dearest(data, x.set, 2);
  lines.push(
    `The set came out on ${formatRelease(x.set.releaseDate)}.${cards.length ? ` Its dearest ${cards.length > 1 ? "cards are" : "card is"} ${and(cards.map((c) => `${c.name} at ${usd(r, c.cents)}`))} on TCGplayer.` : ""}`,
  );
  return lines.join(" ");
}

const none = ({ r, plan }: Ctx): ReactNode => (
  <Prose>
    <p>
      Fewer than {plan.play.need} {r.adjective} stores have any one Play Booster box in stock right now, so there is nothing to rank fairly today.{" "}
      <Link href={guideHref(r, "mtg-booster-box-prices")} prefetch={false}>
        Every set&rsquo;s booster box price
      </Link>{" "}
      is on its own page.
    </p>
  </Prose>
);

const allOf = (r: RegionInfo, type: string, label: string): ReactNode => {
  const href = typeHref(r, type);
  return href ? (
    <Link href={href} prefetch={false} className={LINK}>
      {label} in {r.inName}
    </Link>
  ) : undefined;
};

/** The picks, the two rankings and the first five one by one. */
function topSections(ctx: Ctx): GuideSection[] {
  const { r, data, plan } = ctx;
  const play = plan.play.rows.slice(0, TOP);
  const collector = plan.collector.rows.slice(0, TOP_COLLECTOR);
  const rest = plan.play.rows.length - play.length;
  const dearestBox = plan.play.rows[plan.play.rows.length - 1];
  const live = (footer: ReactNode, table: ReactNode) => (
    <LiveBlock r={r} checked={data.checked} footer={footer}>
      {table}
    </LiveBlock>
  );
  const out: GuideSection[] = [{ id: "picks", title: "Our picks today", live: plan.picks.length > 0, body: plan.picks.length ? live(undefined, <PickList ctx={ctx} />) : none(ctx) }];
  if (play.length)
    out.push({
      id: "ranking",
      title: play.length > 1 ? `The ${play.length} best Play Booster boxes, by price per pack` : "The best Play Booster box, by price per pack",
      live: true,
      body: (
        <>
          {live(
            allOf(r, "play-booster-box", "All Play Booster boxes"),
            <RankTable r={r} rows={play} head="Play Booster box" type="play-booster-box" caption={`The best Magic Play Booster boxes to buy in ${r.inName} today, by price per pack`} />,
          )}
          {rest > 0 && (
            <Prose>
              <p>
                {rest} more {rest === 1 ? "Play Booster box is" : "Play Booster boxes are"} in stock at {nStores(r, plan.play.need)} today, the dearest being {dearestBox.p.name} at {each(r, dearestBox)} a pack.
              </p>
            </Prose>
          )}
        </>
      ),
    });
  if (collector.length)
    out.push({
      id: "collector",
      title: collector.length > 1 ? `The ${collector.length} best Collector Booster boxes` : "The best Collector Booster box",
      live: true,
      body: (
        <>
          <Prose>
            <p>
              Collector Boosters are Magic&rsquo;s premium packs, 12 to a box, so they are ranked among themselves.
              {plan.collector.need !== plan.play.need && ` Fewer stores stock them, so ${plan.collector.need} ${r.adjective} stores are enough for this list.`}
            </p>
          </Prose>
          {live(
            allOf(r, "collector-booster-box", "All Collector Booster boxes"),
            <RankTable r={r} rows={collector} head="Collector Booster box" type="collector-booster-box" caption={`The best Magic Collector Booster boxes to buy in ${r.inName} today, by price per pack`} />,
          )}
        </>
      ),
    });
  if (play.length) {
    const five = plan.play.rows.slice(0, TOLD);
    out.push({
      id: "one-by-one",
      title: `The top ${five.length === TOLD ? "five" : five.length} Play Booster boxes, one by one`,
      body: (
        <>
          <Prose>
            {five.map((x, i) => (
              <Fragment key={x.p.slug}>
                <h3>
                  {i + 1}. {x.p.name}
                </h3>
                <p>{told(ctx, x)}</p>
              </Fragment>
            ))}
          </Prose>
          {five.some((x) => dearest(data, x.set, 1).length > 0) && (
            <Note>Card prices are TCGplayer&rsquo;s market prices in US dollars. A set&rsquo;s dearest cards are often special versions that only its Collector Boosters can hold, and no box promises any card.</Note>
          )}
        </>
      ),
    });
  }
  return out;
}

/** The boxes that cost clearly less or more than they have for the last month, or nothing on a day without two of them. */
function typicalSection(ctx: Ctx): GuideSection[] {
  const { r, data, plan } = ctx;
  if (offTypical(plan, data).length < 2) return [];
  return [
    {
      id: "typical",
      title: "Cheaper or dearer than their typical price today",
      live: true,
      body: (
        <>
          <Prose>
            <p>
              The 30-day typical price is the middle one of a box&rsquo;s cheapest in-stock prices here on each of the last 30 days. These ranked boxes are at least 5% away from theirs today.
            </p>
          </Prose>
          <LiveBlock r={r} checked={data.checked}>
            <OffTable ctx={ctx} />
          </LiveBlock>
        </>
      ),
    },
  ];
}

function howSection({ r, plan }: Ctx): GuideSection {
  const { play, collector } = plan;
  const strong = (s: string) => <strong className="font-semibold text-ink">{s}</strong>;
  const few = play.need !== MIN_STORES || collector.need !== MIN_STORES;
  const stores =
    play.need === collector.need
      ? `${play.need === FEW_STORES ? "Three" : play.need} or more ${r.adjective} stores with it in stock today.`
      : `Today ${play.need} or more ${r.adjective} stores for a Play Booster box, ${collector.need} or more for a Collector Booster box.`;
  return {
    id: "how-we-rank",
    title: "How we rank, and what we leave out",
    body: (
      <>
        <Checklist
          items={[
            <>
              {strong("Price per pack decides.")} The lowest in-stock price{r.market === "US" ? ", at a store or on TCGplayer," : ""} divided by the packs inside. A tie goes to the box more stores have.
            </>,
            <>
              {strong("Each kind of pack has its own list.")} A Collector Booster costs several times a Play Booster and is a different pack, so one list for both would say nothing.
            </>,
            <>
              {strong("Several stores must have it.")} {stores}
              {few && " We ask for five wherever at least eight boxes of a kind reach that, and for three otherwise."}
            </>,
            <>
              {strong("One odd listing can’t win.")} A price more than a third below what the middle store asks counts only when a second seller asks about the same.
            </>,
            <>
              {strong("Released sets only.")} Pre-orders are never ranked against boxes you can have this week. The next set&rsquo;s cheapest one is shown apart.
            </>,
            <>
              {strong("Full-size packs only.")} {and([...SMALL_PACKS].flatMap((c) => SET_BY_CODE.get(c)?.name ?? []))} are left out: their boosters hold fewer cards, so a price per pack would flatter them.
            </>,
            <>
              {strong("Factory-sealed and in English.")} Opened or damaged boxes, other languages and stores&rsquo; own bundles are left out.
            </>,
            <>
              {strong("Prices before shipping.")} Each one is the seller&rsquo;s own listed price in {r.currency}.
            </>,
            <>
              {strong("Redone at every check.")} The order is worked out again each time we read the stores&rsquo; prices.
            </>,
          ]}
        />
        <NextLinks
          links={[
            { href: `/${r.region}/tools/value-checker`, label: "Check a price you’ve seen", icon: "search" },
            { href: `/${r.region}/cheapest-packs`, label: "Cheapest packs of every set", icon: "tag" },
            { href: `/${r.region}/stores`, label: `The stores we check in ${r.inName}`, icon: "store" },
          ]}
        />
      </>
    ),
  };
}

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const plan = rankedPlan(data);
  const ctx: Ctx = { r, data, plan };
  const [best] = plan.play.rows;
  const [premium] = plan.collector.rows;
  const next = plan.preorders[0];
  const five = plan.play.rows.slice(0, TOLD);

  const decisions: { when: ReactNode; then: ReactNode }[] = [
    {
      when: "You want the most packs for your money",
      then: best ? (
        <>
          The top of the Play Booster list:{" "}
          <Link href={productHref(r, best.p)} prefetch={false}>
            {best.p.name}
          </Link>
          , {each(r, best)} a pack today.
        </>
      ) : (
        <>
          <Link href={`/${r.region}/cheapest-packs`} prefetch={false}>
            Today&rsquo;s cheapest packs
          </Link>
          , whatever they come in.
        </>
      ),
    },
    {
      when: "You want foils and special versions",
      then: (
        <>
          A Collector Booster box: 12 premium packs{premium ? `, from ${m(r, premium.cents)} on today’s list` : ""}.{" "}
          <Link href={guideHref(r, "is-a-collector-booster-box-worth-it")} prefetch={false}>
            Is a Collector Booster box worth it?
          </Link>
        </>
      ),
    },
    {
      when: "You want one particular card",
      then: (
        <>
          Buy that card. A box is random packs and promises none of them.{" "}
          <Link href="/card-prices" prefetch={false}>
            What single cards sell for
          </Link>
          .
        </>
      ),
    },
    {
      when: "You’re drafting with friends",
      then: (
        <>
          A Play Booster box. A draft takes three packs a player, so 30 packs are enough for ten people.{" "}
          <Link href={guideHref(r, "magic-draft-night-vs-play-booster-box")} prefetch={false}>
            Draft Night or a booster box
          </Link>{" "}
          compares the cost per player.
        </>
      ),
    },
    {
      when: "It’s a present, or your first Magic",
      then: (
        <>
          Not a booster box yet.{" "}
          <Link href={guideHref(r, "best-magic-product-for-beginners")} prefetch={false}>
            The best first Magic product
          </Link>{" "}
          is ready to play out of the box.
        </>
      ),
    },
    {
      when: "You only want a few packs",
      then: (
        <>
          A Bundle or loose packs.{" "}
          <Link href={guideHref(r, "cheapest-way-to-buy-magic-packs")} prefetch={false}>
            Which product has the cheapest pack today
          </Link>
          .
        </>
      ),
    },
    {
      when: "You don’t know which set to choose",
      then: (
        <>
          Start with what you like: Magic&rsquo;s own worlds, or a film, game or comic you know.{" "}
          <Link href={guideHref(r, "best-magic-sets-to-buy")} prefetch={false}>
            The best Magic sets to buy
          </Link>{" "}
          has each one&rsquo;s prices side by side.
        </>
      ),
    },
    ...(next
      ? [
          {
            when: "You’d rather have the next set",
            then: (
              <>
                {next.set.name} comes out on {formatRelease(next.set.releaseDate)}.{" "}
                <Link href={productHref(r, next.p)} prefetch={false}>
                  Its Play Booster box
                </Link>{" "}
                is {m(r, next.cents)} on pre-order today.
              </>
            ),
          },
        ]
      : []),
  ];

  const faq: Faq[] = [
    ...(best
      ? [
          {
            q: "What is the best Magic booster box to buy right now?",
            a: `By price per pack, ${best.p.name}: ${priceAt(ctx, best)}, or ${each(r, best)} a pack, in stock at ${plural(best.p.inStockStores, `${r.adjective} store`)}.${
              premium ? ` The best Collector Booster box is ${premium.p.name} at ${m(r, premium.cents)}.` : ""
            }`,
          },
          {
            q: "How much should a Magic booster box cost?",
            a: `${firstCost(r, five, "Play Booster box")}${premium ? ` ${firstCost(r, plan.collector.rows.slice(0, TOLD), "Collector Booster box")}` : ""}`,
          },
        ]
      : []),
    ...(plan.collector.rows.length > 1
      ? [
          {
            q: "What is the best MTG Collector Booster box to buy right now?",
            a: `By price per pack: ${and(plan.collector.rows.slice(0, 3).map((x) => `${x.p.name} (${m(r, x.cents)}, ${each(r, x)} a pack)`))}. We count only boxes that ${nStores(r, plan.collector.need)} have in stock.`,
          },
        ]
      : []),
    {
      q: "How many packs are in a Magic booster box?",
      a: "A Play Booster box holds 30 packs since Aetherdrift (February 2025) and 36 before that. A Collector Booster box holds 12. The older Draft Booster boxes usually hold 36.",
    },
    {
      q: "Should I buy a Play Booster box or a Collector Booster box?",
      a: `${best && premium ? `For packs to open or draft, a Play Booster box: the best one comes to ${each(r, best)} a pack today, the best Collector Booster box to ${each(r, premium)}. ` : "For packs to open or draft, a Play Booster box. "}A Collector Booster box is for foils and special versions.`,
    },
    ...(next
      ? [
          {
            q: `Should I wait for ${next.set.name}?`,
            a: `It comes out on ${formatRelease(next.set.releaseDate)}, and its Play Booster box is ${m(r, next.cents)} on pre-order today${best ? `, against ${m(r, best.cents)} for the box at the top of this list` : ""}. To open packs now, buy a box that is in stock. For the new cards, pre-order, and check first whether the store charges you now or when it ships.`,
          },
        ]
      : []),
    {
      q: "Do these prices include shipping?",
      a: "No. They are the sellers’ own listed prices. On a box’s own page you can compare the price with shipping added, for every store whose rates we know.",
    },
  ];

  return {
    answer: bestAnswer(r, plan.play.rows.slice(0, 3).map((x) => bestFact(x, data, r.market)), premium ? bestFact(premium, data, r.market) : null, data.checked),
    ranking: plan.play.rows.map((x) => x.p),
    intro: (
      <Lede>
        A Magic booster box holds 30 or 36 Play Boosters, or 12 Collector Boosters, all from one set, so we rank each kind by the price of one pack. Only boxes that several {r.adjective} stores have in stock count, and
        nobody can pay for a place.
      </Lede>
    ),
    sections: [
      ...topSections(ctx),
      { id: "which-one", title: "Which box is right for you?", body: <Decisions rows={decisions} /> },
      ...typicalSection(ctx),
      howSection(ctx),
      faqSection(faq, "questions", "Questions buyers ask"),
      whereToBuy(r, {
        tcg: { query: "Play Booster Box", label: "Magic booster boxes" },
        links: [
          { href: guideHref(r, "mtg-booster-box-prices"), label: "Booster box prices of every set" },
          { href: guideHref(r, "how-to-avoid-resealed-magic-products"), label: "How to spot a resealed box" },
        ],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
