import { TitleAds } from "@/components/TitleAds";
import { WeeklyDropsBox } from "@/components/WeeklyDropsBox";
import { weeklyBoxLive } from "@/lib/weekly-box";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import type { Metadata } from "next";
import { cache } from "react";
import { movesThin } from "@/lib/section-thin";
import Link from "@/components/Link";
import { AnswerLine } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { movesAnswer } from "@/lib/answer-lines";
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import { isoOfDay } from "@/lib/price-history";
import { formatRelease } from "@/lib/release";
import { regionOrNotFound, type Market, type RegionInfo } from "@/lib/regions";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { SET_BY_CODE } from "@/lib/sets";
import { MIN_DAYS_MOVES, MOVE_DAYS, MOVE_MIN_CENTS, MOVE_MIN_PCT, type PriceMove } from "@/lib/stock";
import { priceMovesData } from "@/lib/stock-data";
import { storesInMarket } from "@/lib/stores";
import { RegionLine } from "@/components/RegionLine";

// /<region>/price-moves: the week's biggest changes in the cheapest in-stock price, from the daily price history, for popular sets'
// headline products only (lib/stock.ts popularSetCodes, MOVE_TYPES): creators talk about select products of popular sets, not every
// set. At least MOVE_MIN_PCT% and MOVE_MIN_CENTS either way; under MIN_DAYS_MOVES days of snapshots, an honest empty state.
// Rendered per request and kept by Vercel's CDN for a day (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

// Shared by generateMetadata (the noindex rule, lib/section-thin.ts) and the page: one read per render.
const getMoves = cache((market: Market) => priceMovesData(market));

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const title = seoCopy.movesTitle(r);
  const data = await getMoves(r.market);
  return {
    ...pageMeta({
      title: seoTitleText(title),
      description: seoCopy.movesDescription(r),
      path: `/${r.region}/price-moves`,
      alternates: regionAlternates(r.region, "/price-moves"),
      noindex: movesThin(data.up.length + data.down.length),
    }),
    title,
  };
}

export default async function PriceMovesPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const data = await getMoves(r.market);
  const path = `/${r.region}/price-moves`;
  // Falls first: what a shopper can use, and where the weekly price-drop posts lead (#down). A week with only rises opens with those.
  const order = !data.down.length && data.up.length ? (["up", "down"] as const) : (["down", "up"] as const);
  const all = order.flatMap((dir) => data[dir]);
  const ld = all.length ? itemListJsonLd({ name: `Magic sealed price moves in ${r.inName}`, path, items: all.map(({ card }) => ({ path: `/${r.region}/p/${card.slug}`, name: card.name, image: card.imageUrl })) }) : null;
  const setNames = data.sets.map((c) => SET_BY_CODE.get(c)?.name).filter(Boolean) as string[];
  const latest = data.through != null ? formatRelease(isoOfDay(data.through)) : null;
  const empty = (dir: "up" | "down") => (
    <Empty actions={[{ href: `/${r.region}/deals`, label: "Deals today" }]}>
      No popular set&rsquo;s headline product moved {dir} by {MOVE_MIN_PCT}% or more this week in {r.inName}.
    </Empty>
  );
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Price moves" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Prices · {r.name}</div>
        <h1 className="mt-2 page-title">Biggest price moves this week in {r.inName}</h1>
        <AnswerLine
          parts={movesAnswer(r, data.down[0] ? { name: data.down[0].card.name, ...data.down[0].move } : null, data.up[0] ? { name: data.up[0].card.name, ...data.up[0].move } : null, data.through != null ? isoOfDay(data.through) : null)}
          stores={storesInMarket(r.market).length}
          adjective={r.adjective}
        />
        <RegionLine />
        <TitleAds />
      </header>

      {!data.enough ? (
        <div className="mt-8">
          <Empty actions={[{ href: `/${r.region}/deals`, label: "Deals today" }, { href: `/${r.region}/back-in-stock`, label: "Back in stock" }]}>
            Not enough history yet: a week-over-week move needs {MIN_DAYS_MOVES} daily snapshots, and MTG Compare has {data.days}. This page fills in by itself once it has them.
          </Empty>
        </div>
      ) : (
        <>
          {order.map((dir, i) => (
            <Section
              key={dir}
              id={dir}
              title={dir === "down" ? "Down this week" : "Up this week"}
              kicker={`Biggest ${dir === "down" ? "fall" : "rise"} first, prices before shipping`}
              className={i ? "mt-12 sm:mt-16" : "mt-8 sm:mt-12"}
            >
              {data[dir].length ? <MoveList items={data[dir]} r={r} /> : empty(dir)}
            </Section>
          ))}
        </>
      )}
      {/* The weekly price-drops email, one field (components/WeeklyDropsBox.tsx, 2026-11-12). */}
      {weeklyBoxLive() && <WeeklyDropsBox site={ALERT_SITE_KEY} region={r.market} siteName="MTG Compare" placement="price-moves" className="mt-10 max-w-2xl" buttonClassName="btn-primary min-h-11" />}
      <div className="mt-10 max-w-3xl space-y-3 text-sm text-muted">
        <p>
          The cheapest in-stock price at {r.adjective} stores{r.market === "US" ? " and TCGplayer" : ""} today against {MOVE_DAYS} days ago, for popular sets&rsquo; booster boxes, bundles and Commander decks.
          A move counts from {MOVE_MIN_PCT}% and {money(MOVE_MIN_CENTS, r.market)}. It is what the shelves did, not where they are going.
        </p>
        <p>
          {data.days > 0 ? `From MTG Compare's daily snapshots: ${data.days} ${data.days === 1 ? "day" : "days"} so far${latest ? `, the latest ${latest}` : ""}.` : "MTG Compare's daily snapshots are not available right now."}
          {setNames.length > 0 && <> Sets watched: {setNames.join(", ")}.</>}
        </p>
        <p>
          Prices exclude shipping. A week of snapshots is a short window: one store listing or selling out moves the cheapest price. See also{" "}
          <Link href={`/${r.region}/guides`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
            the buying guides
          </Link>{" "}
          and{" "}
          <Link href={`/${r.region}/insights`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
            Market Insights
          </Link>
          .
        </p>
      </div>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </div>
  );
}

function MoveList({ items, r }: { items: { card: ProductCardData; move: PriceMove }[]; r: RegionInfo }) {
  return (
    <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
      {items.map(({ card, move }) => (
        <li key={card.slug}>
          <StockRow
            p={card}
            r={r}
            extra={
              <span className={`tabular text-[11px] font-semibold ${move.pct > 0 ? "text-sold" : "text-open"}`}>
                {move.pct > 0 ? "▲" : "▼"} {Math.abs(move.pct)}% · {money(move.before, r.market)} {MOVE_DAYS} days ago
              </span>
            }
          />
        </li>
      ))}
    </ol>
  );
}
