import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import Link from "next/link";
import { AnswerLine } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { ProductCard } from "@/components/ProductCard";
import { KeepUpStrip } from "@/components/KeepUpStrip";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import { movesAnswer } from "@/lib/answer-lines";
import type { ProductCardData } from "@/lib/data";
import { cardsFor } from "@/content/guides/more-data";
import { money } from "@/lib/format";
import { hotChart, hotDrops, hotMove, hotName, HOT_FIRST, HOT_MIN_PCT, type HotRow } from "@/lib/hot100";
import { readPriceHistory } from "@/lib/price-history";
import { regionOrNotFound, type RegionInfo } from "@/lib/regions";
import { formatRelease } from "@/lib/release";
import { itemListJsonLd, jsonLd, pageMeta } from "@/lib/seo";
import { DISCORD_INVITE, SITE_NAME } from "@/lib/site";
import { storesInMarket } from "@/lib/stores";
import { RegionLine } from "@/components/RegionLine";

// /<region>/hot-100: the rolling weekly Hot 100 (lib/hot100.ts; owner, 2026-11-18), one stable URL a week's Reddit post links.
// Rendered per request and kept by Vercel's CDN for a day (next.config.js), never ISR. Its share card is /og/hot-100/<region>.
// Nine in ten Reddit visitors are on a phone, and they came for the chart: there it starts on the first screen (2026-12-22).
export const dynamic = "force-dynamic";

const NOUN = "Magic sealed";

export function generateMetadata({ params }: { params: { region: string } }): Metadata {
  const r = regionOrNotFound(params.region);
  const c = hotChart(readPriceHistory(), r.market);
  const n = c?.rows.length ?? 0;
  const top = c?.rows[0];
  return pageMeta({
    title: c && top ? `${SITE_NAME} ${hotName(n)}: the ${NOUN} prices that rose most this week (${r.short}, to ${formatRelease(c.through)})` : `${SITE_NAME} Hot 100 (${r.short})`,
    description: `This week's ${NOUN} risers and biggest drops at ${r.adjective} stores: every product whose cheapest in-stock price rose in the last seven days, ranked, with its place on last week's chart, and the ones that fell most.`,
    path: `/${r.region}/hot-100`,
    image: c ? `/og/hot-100/${r.region}?w=${c.through}&v=2` : `/og/hot-100/${r.region}`,
    noindex: n < 5,
  });
}

export default async function Hot100Page({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const history = readPriceHistory();
  const c = hotChart(history, r.market);
  const falls = hotDrops(history, r.market);
  const cards = c ? await cardsFor(r.market, [...c.rows, ...falls].map((x) => x.slug)) : [];
  const bySlug = new Map(cards.map((x) => [x.slug, x]));
  const rows = (c?.rows ?? []).map((row) => ({ row, card: bySlug.get(row.slug) })).filter((x) => !!x.card);
  const drops = falls.map((row) => ({ row, card: bySlug.get(row.slug) })).filter((x) => !!x.card);
  const n = c?.rows.length ?? 0;
  const path = `/${r.region}/hot-100`;
  const ld = itemListJsonLd({ name: `${SITE_NAME} ${hotName(n)}, ${r.name}`, path, items: rows.map(({ card }) => ({ path: `/${r.region}/p/${card!.slug}`, name: card!.name, image: card!.imageUrl })) });
  const named = (x?: { card?: ProductCardData; row: Pick<HotRow, "before" | "after" | "pct"> }) => (x ? { name: x.card!.name, before: x.row.before, after: x.row.after, pct: x.row.pct } : null);
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: n ? hotName(n) : "Hot 100" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">This week · {r.name}</div>
        <h1 className="mt-2 page-title">
          {SITE_NAME} {n ? hotName(n) : "Hot 100"}
        </h1>
        <AnswerLine parts={movesAnswer(r, named(drops[0]), named(rows[0]), c?.through, "up")} stores={storesInMarket(r.market).length} adjective={r.adjective} />
        <RegionLine />
        <TitleAds />
      </header>
      {rows.length > 0 && (
        // "Shop the top risers" (boardroom, 2026-11-20): the week's top three as product cards; a click opens the quick view with every
        // store's price. Not on a phone: three cards across are too narrow for a price, and the chart's own first rows say the same.
        <section className="mt-6 hidden sm:block" aria-labelledby="shop-risers">
          <h2 id="shop-risers" className="text-lg font-bold">Shop the top risers</h2>
          <p className="text-sm text-muted">Cheapest in-stock price at {r.adjective} stores now. Tap one for every store.</p>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:max-w-2xl">
            {rows.slice(0, 3).map(({ card }) => (
              <ProductCard key={card!.slug} p={card!} region={r.region} />
            ))}
          </div>
        </section>
      )}
      <section id="hot" className="mt-6 sm:mt-16">
        {/* On a phone the page's heading has just said it, so the chart starts there. */}
        <div className="sr-only sm:not-sr-only sm:mb-6">
          {c && <div className="eyebrow mb-1">Week to {formatRelease(c.through)}</div>}
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{n ? `The ${hotName(n)}` : "The chart"}</h2>
        </div>
        {rows.length ? (
          <ol className={CHART}>
            {rows.slice(0, HOT_FIRST).map(({ card, row }) => (
              <ChartRow key={row.slug} card={card!} r={r} row={row} move={hotMove(row, c!.lastWeekSize)} />
            ))}
          </ol>
        ) : (
          <Empty actions={[{ href: `/${r.region}/price-moves`, label: "Price moves today" }]}>No product&rsquo;s price rose {HOT_MIN_PCT}% or more this week in {r.inName}.</Empty>
        )}
        {/* Owned audience (2026-11-20): the week's drops by email or the Discord (components/KeepUpStrip.tsx), after the first ten rows. */}
        <KeepUpStrip site={ALERT_SITE_KEY} region={r.market} siteName={SITE_NAME} discordHref={DISCORD_INVITE} className="my-5 sm:max-w-2xl" buttonClassName="btn-primary min-h-10" />
        {rows.length > HOT_FIRST && (
          <ol start={HOT_FIRST + 1} className={CHART}>
            {rows.slice(HOT_FIRST).map(({ card, row }) => (
              <ChartRow key={row.slug} card={card!} r={r} row={row} move={hotMove(row, c!.lastWeekSize)} />
            ))}
          </ol>
        )}
      </section>
      {drops.length > 0 && (
        <Section id="drops" title="Biggest drops this week" kicker={c ? `Week to ${formatRelease(c.through)}` : undefined}>
          <p className="mb-3 max-w-3xl text-sm text-muted">
            The same seven days the other way: products whose cheapest in-stock price fell {HOT_MIN_PCT}% or more, with two or more stores in stock on both days, biggest fall first.
          </p>
          <ol className={CHART}>
            {drops.map(({ card, row }) => (
              <ChartRow key={row.slug} card={card!} r={r} row={row} />
            ))}
          </ol>
        </Section>
      )}
      <nav className="mt-10 flex flex-wrap gap-2 text-sm" aria-label="More price moves">
        <Link href={`/${r.region}/price-moves`} prefetch={false} className="chip py-2">
          Price moves today
        </Link>
        <Link href={`/${r.region}/deals`} prefetch={false} className="chip py-2">
          Deals today
        </Link>
      </nav>
      <p className="mt-6 max-w-3xl text-sm text-muted">
        {c ? `${formatRelease(c.from)} to ${formatRelease(c.through)}. ` : ""}The {NOUN} products whose cheapest in-stock price at {r.adjective} stores rose most over the last seven days, biggest
        rise first, with each one&rsquo;s place on last week&rsquo;s chart. A product counts when two or more stores had it in stock on both days and its price rose{" "}
        {HOT_MIN_PCT}% or more. A short week is a shorter chart, never padded. Prices exclude shipping. One store listing or selling out can move the cheapest price, so a single week is a short window. This is what the shelves did, not a forecast.
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      {/* The Reddit buy prompt (HotBuyNudge) was retired on 2026-12-12: buy clickers 14 with it vs 19 without. */}
    </div>
  );
}

const CHART = "grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]";

/**
 * One line of the chart: its place, then the product. From sm the place has a column of its own; on a phone that column cost the name a
 * third of its width ("Secret Lair Drop: Secretversary…"), so it stands over the photo instead (StockRow `placed` leaves it the room).
 * `move` is its place against last week's chart; a drop has none.
 */
function ChartRow({ card, r, row, move }: { card: ProductCardData; r: RegionInfo; row: Pick<HotRow, "rank" | "pct" | "before" | "after">; move?: string }) {
  const rose = row.pct > 0;
  return (
    <li className="relative flex items-stretch gap-2">
      <div className="pointer-events-none absolute left-2.5 top-2 z-10 flex w-16 items-baseline justify-between gap-1 sm:static sm:w-12 sm:shrink-0 sm:flex-col sm:items-center sm:justify-center sm:rounded-lg sm:bg-surface sm:text-center">
        <span className="font-display text-base font-bold leading-5 tabular sm:text-lg">#{row.rank}</span>
        {move && <span className="text-[10px] font-semibold text-muted">{move}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <StockRow
          p={card}
          r={r}
          buy
          placed
          extra={
            <span className={`tabular text-xs font-semibold ${rose ? "text-ink" : "text-open"}`}>
              {rose ? "▲" : "▼"} {Math.abs(row.pct)}% · {money(row.before, r.market)} → {money(row.after, r.market)}
            </span>
          }
        />
      </div>
    </li>
  );
}
