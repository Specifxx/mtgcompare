import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { InsightsGate } from "@/components/InsightsGate";
import { money } from "@/lib/format";
import { beatsBaseline, HORIZON, LOOKBACK, RISE, THIN_DAYS, wilson, type SignalKind, type Tally } from "@/lib/insights";
import { insightsData, type InsightItem } from "@/lib/insights-data";
import { isoOfDay } from "@/lib/price-history";
import { formatRelease } from "@/lib/release";
import { regionOrNotFound, type RegionInfo } from "@/lib/regions";
import { pageMeta } from "@/lib/seo";

// /<region>/insights: Market Insights (owner, 2026-12-17: "projections … like what actual real-life traders do"), a Premium tool.
// Signals about where a product's cheapest STORE price may go next (lib/insights.ts), each beside its own walk-forward back-test on
// this market's history, and the scored log of every call. Store prices only (lib/store-history.ts: never TCGplayer, eBay or Amazon,
// whose terms forbid modelling their prices). Every visitor sees the back-tests and three rows a list; members see every row and the
// screen (components/InsightsGate.tsx). Noindex: a tool, not a search page. Rendered per request and kept by Vercel's CDN for a day
// (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { region: string } }): Metadata {
  const r = regionOrNotFound(params.region);
  const title = `Market Insights: Magic sealed in ${r.inName}`;
  return {
    ...pageMeta({
      title,
      description: `Which Magic sealed products sit under their 28-day price level, where stores are running low, and what ran up, at ${r.adjective} stores, each signal with its back-tested hit rate.`,
      path: `/${r.region}/insights`,
      noindex: true,
    }),
    title,
  };
}

const KIND: Record<SignalKind, { title: string; kicker: string; noun: string; claim: string }> = {
  dip: {
    title: "Under its 28-day level",
    kicker: "Biggest gap first",
    noun: "products under their 28-day level",
    claim: `The 7-day median of the cheapest store price is ${Math.round(RISE * 100)}%+ under the same median ${LOOKBACK} days earlier, with 2+ stores in stock.`,
  },
  thin: {
    title: "Stock thinning",
    kicker: "Most stores lost first",
    noun: "products with thinning stock",
    claim: `30%+ fewer stores have it in stock than ${THIN_DAYS} days ago (at least 2 fewer).`,
  },
  spike: {
    title: "Ran up in 28 days",
    kicker: "A caution, not a pick",
    noun: "products that ran up",
    claim: `The 7-day median of the cheapest store price is 15%+ over the same median ${LOOKBACK} days earlier.`,
  },
};

const pct = (k: number, n: number) => (n ? Math.round((k / n) * 100) : 0);

function Evidence({ kind, t, all, periods, r }: { kind: SignalKind; t: Tally; all: Tally; periods: number; r: RegionInfo }) {
  if (!t.n || periods < 1) return <p className="mt-1 text-sm text-muted">Back-test: not enough history in {r.inName} yet.</p>;
  const [lo, hi] = wilson(t.rose, t.n);
  const base = pct(all.rose, all.n);
  const good = beatsBaseline({ horizon: HORIZON, periods, all, by: { dip: t, thin: t, spike: t } }, kind);
  return (
    <p className="mt-1 max-w-3xl text-sm">
      <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${good ? "bg-open-soft text-open" : "bg-sold-soft text-sold"}`}>
        {good ? (kind === "spike" ? "Back-test: rose less often" : "Back-test: beat the baseline") : "Back-test: not proven here"}
      </span>
      In our back-test, the cheapest price rose {Math.round(RISE * 100)}%+ within {HORIZON} days for <strong>{pct(t.rose, t.n)}%</strong> of {t.n} past calls (likely range {lo}-{hi}%), against{" "}
      <strong>{base}%</strong> of all products; {pct(t.fell, t.n)}% of calls went the other way by {Math.round(RISE * 100)}%+. {periods} weekly {periods === 1 ? "period" : "periods"}.
    </p>
  );
}

function rowsFor(kind: SignalKind, items: InsightItem[], r: RegionInfo): ReactNode[] {
  return items.map(({ card, signal: s }) => (
    <StockRow
      key={card.slug}
      p={card}
      r={r}
      extra={
        <span className={`tabular text-[11px] font-semibold ${kind === "dip" ? "text-open" : "text-sold"}`}>
          {kind === "thin"
            ? `Stores in stock ${s.storesBefore} → ${s.stores} in ${THIN_DAYS} days`
            : `${s.pct > 0 ? "▲" : "▼"} ${Math.abs(s.pct)}% against ${LOOKBACK} days ago · ${money(s.before, r.market)} then`}
        </span>
      }
    />
  ));
}

function Spark({ points }: { points: { day: number; pct: number }[] }) {
  if (points.length < 2) return null;
  const ys0 = points.map((p) => p.pct);
  if (Math.max(...ys0) - Math.min(...ys0) < 1) return null;
  const w = 320;
  const ht = 64;
  const ys = points.map((p) => p.pct);
  const lo = Math.min(-5, ...ys);
  const hi = Math.max(5, ...ys);
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => ht - ((v - lo) / (hi - lo)) * ht;
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${w} ${ht}`} className="mt-2 h-16 w-full max-w-sm" role="img" aria-label="Typical 28-day move by day">
      <line x1="0" x2={w} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity="0.2" />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" className="text-brand-strong" />
    </svg>
  );
}

export default async function InsightsPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const data = await insightsData(r.market);
  const latest = data.through != null ? formatRelease(isoOfDay(data.through)) : null;
  const idx = data.index.at(-1);
  const scored = (["dip", "thin", "spike"] as const).reduce((n, k) => n + data.calls.by[k].n, 0);
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Market Insights" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Premium · Market Insights · {r.name}</div>
        <h1 className="mt-2 page-title">Where Magic sealed prices may go next in {r.inName}</h1>
        <p className="page-lead mt-3">
          Three signals read from {r.adjective} stores&rsquo; own prices every day, each shown with how it did in our back-test on this market&rsquo;s history. Store prices only: the
          cheapest in-stock price at independent stores, never a marketplace.
        </p>
        <p className="mt-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
          <strong>Not financial advice.</strong> These are statistics about past prices, and projections can be wrong: even the best signal here misses most of the time. Buy what you
          want to own or open.
        </p>
        <p className="mt-2 text-sm text-muted">
          {data.days > 0 ? `${data.days} days of daily store snapshots${latest ? `, the latest ${latest}` : ""}.` : "The daily store snapshots are not available right now."}
        </p>
        <TitleAds />
      </header>

      <Section id="pulse" title="Market pulse" kicker={`${r.name}, every product with 2+ stores`}>
        {idx ? (
          <div className="card max-w-3xl p-5">
            <div className="grid grid-cols-3 gap-3 text-center">
              {(["dip", "thin", "spike"] as const).map((k) => (
                <a key={k} href={`#${k}`} className="rounded-lg border border-line px-2 py-3 hover:border-brand-strong">
                  <div className="text-2xl font-semibold tabular">{data.counts[k]}</div>
                  <div className="mt-1 text-xs text-muted">{KIND[k].title}</div>
                </a>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">
              Of {idx.n} products priced at 2+ stores. Typical move of the cheapest store price over {LOOKBACK} days:{" "}
              <strong className="text-ink tabular">
                {idx.pct > 0 ? "+" : ""}
                {idx.pct}%
              </strong>
              .
            </p>
            <Spark points={data.index} />
          </div>
        ) : (
          <Empty actions={[{ href: `/${r.region}/price-moves`, label: "Price moves" }]}>Not enough store history in {r.inName} yet for the market pulse.</Empty>
        )}
      </Section>

      {(["dip", "thin", "spike"] as const).map((k) => (
        <Section key={k} id={k} title={KIND[k].title} kicker={KIND[k].kicker}>
          <p className="max-w-3xl text-sm text-muted">{KIND[k].claim}</p>
          <Evidence kind={k} t={data.test.by[k]} all={data.test.all} periods={data.test.periods} r={r} />
          <div className="mt-4">
            {data.lists[k].length ? (
              <InsightsGate rows={rowsFor(k, data.lists[k], r)} types={data.lists[k].map((x) => x.card.productType)} total={data.lists[k].length} noun={KIND[k].noun} />
            ) : (
              <Empty>Nothing in {r.inName} meets this signal today.</Empty>
            )}
          </div>
        </Section>
      ))}

      <Section id="scoreboard" title="Scoreboard" kicker="Every call, scored after the fact">
        <div className="card max-w-3xl p-5 text-sm">
          <p>
            Each day&rsquo;s calls are written to a public log ({" "}
            <a href="https://github.com/Specifxx/mtgcompare/blob/main/data/public/insights-calls.json" className="font-semibold text-brand-strong hover:underline" rel="nofollow">
              insights-calls.json
            </a>
            ) the day they are made and never edited, then scored {HORIZON} days later. Unlike a back-test, nobody can tune this record after the fact.
          </p>
          {scored ? (
            <ul className="mt-3 grid gap-1">
              {(["dip", "thin", "spike"] as const).map((k) => {
                const t = data.calls.by[k];
                return (
                  <li key={k}>
                    <strong>{KIND[k].title}:</strong> {t.n ? `${pct(t.rose, t.n)}% of ${t.n} calls rose ${Math.round(RISE * 100)}%+, ${pct(t.fell, t.n)}% went the other way.` : "no calls scored yet."}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-muted">The log started on 17 December 2026; the first calls are scored {HORIZON} days after they were made.</p>
          )}
          {data.calls.open > 0 && <p className="mt-2 text-muted">{data.calls.open} calls are still inside their {HORIZON}-day window.</p>}
        </div>
      </Section>

      <Section id="method" title="How it works" kicker="Method and limits">
        <div className="max-w-3xl space-y-3 text-sm">
          <p>
            Every day MTG Compare records the cheapest in-stock price at {r.adjective} independent stores and how many stores have each product in stock. Signals use the 7-day median of
            that price, so one store&rsquo;s listing or sell-out does not set them off, and moves of 3x or more are left out as mismatched listings.
          </p>
          <p>
            The back-test replays the same rules on past days using only what was known on each day, then checks the price {HORIZON} days later, one week apart so no week counts twice. The
            baseline is every product priced that day. History is short (store snapshots began on 22 October 2026), so the ranges are wide; they narrow as the weeks add up.
          </p>
          <p>
            What it cannot see: reprints, new product announcements, tournament results and box openings. Prices exclude shipping. Not financial advice. See also{" "}
            <Link href={`/${r.region}/price-moves`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
              this week&rsquo;s price moves
            </Link>
            .
          </p>
        </div>
      </Section>
    </div>
  );
}
