import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { MoverRows } from "@/components/MoversBox";
import { WeeklyDropsBox } from "@/components/WeeklyDropsBox";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import { weeklyBoxLive } from "@/lib/weekly-box";
import { formatRelease } from "@/lib/release";
import { isoOfDay } from "@/lib/price-history";
import { regionOrNotFound, X_DEFAULT_REGION, type Market } from "@/lib/regions";
import { articleJsonLd, itemListJsonLd, jsonLd, pageMeta } from "@/lib/seo";
import { winnersData } from "@/lib/stock-data";
import { dayOfIso, EDITION_TAKE, editionName, editionPath, isEditionDay, MIN_PCT } from "@/lib/winners";

// /<region>/winners-losers/<yyyy-mm-dd>: one week's named post (owner, 2026-12-19: the MTGStocks habit loop; lib/winners.ts). The
// week ends on a Thursday; the date in the URL is that Thursday. Built from data/public/price-history.json alone, so a past edition
// never changes. Not a Thursday, or a date after the history: 404. An edition older than the history window: an honest empty state,
// noindex, never a 404 (URL freeze). Indexable only in the default region with EDITION_MIN_MOVES or more moves (core update rules:
// one strong page a week, not seven regional copies). Rendered per request and kept a day by Vercel's CDN (CDN_PAGES), never ISR.
export const dynamic = "force-dynamic";

const getEdition = cache((market: Market, day: number) => winnersData(market, day));

function parse(params: { region: string; week: string }) {
  const r = regionOrNotFound(params.region);
  const day = dayOfIso(params.week);
  if (day == null || !isEditionDay(day)) notFound();
  return { r, day };
}

export async function generateMetadata({ params }: { params: { region: string; week: string } }): Promise<Metadata> {
  const { r, day } = parse(params);
  const data = await getEdition(r.market, day);
  if (data.days.length && day > data.days[0]) notFound();
  const lead = data.winners[0] ?? data.losers[0];
  const title = `MTG sealed winners & losers, ${editionName(day).toLowerCase()} (${r.name})`;
  const description = data.held
    ? `The Magic sealed products whose cheapest in-stock price in ${r.inName} rose or fell most in the ${editionName(day).toLowerCase()}: ${data.winners.length} up, ${data.losers.length} down, from MTG Compare's daily store snapshots.`
    : `This week's Magic sealed price moves in ${r.inName} are older than the price history MTG Compare keeps.`;
  return pageMeta({
    title,
    description,
    path: editionPath(r.region, day),
    // A real product photo as the link preview (the guide-thumbnail rule, owner 2026-12-18): the week's biggest mover's share card.
    image: lead ? `/og/p/${r.region}/${lead.card.slug}` : null,
    noindex: !(r.region === X_DEFAULT_REGION && data.held && data.indexable),
  });
}

export default async function EditionPage({ params }: { params: { region: string; week: string } }) {
  const { r, day } = parse(params);
  const data = await getEdition(r.market, day);
  if (data.days.length && day > data.days[0]) notFound();
  const name = editionName(day);
  const path = editionPath(r.region, day);
  const from = formatRelease(isoOfDay(day - 7));
  const to = formatRelease(isoOfDay(day));
  const at = data.days.indexOf(day);
  const newer = at > 0 ? data.days[at - 1] : null;
  const older = at >= 0 && at + 1 < data.days.length ? data.days[at + 1] : null;
  const lead = data.winners[0] ?? data.losers[0];
  const ld = [
    articleJsonLd({ title: `MTG sealed winners & losers: ${name}`, description: `Biggest Magic sealed price rises and falls in ${r.inName}, ${from} to ${to}.`, path, published: isoOfDay(day + 1), updated: isoOfDay(day + 1), image: lead?.card.imageUrl ?? null }),
    ...(data.winners.length + data.losers.length
      ? [itemListJsonLd({ name: `MTG sealed winners & losers in ${r.inName}, ${name}`, path, items: [...data.winners, ...data.losers].map(({ card }) => ({ path: `/${r.region}/p/${card.slug}`, name: card.name, image: card.imageUrl })) })]
      : []),
  ];
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { href: `/${r.region}/winners-losers`, label: "Winners & losers" }, { label: name }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Weekly · {r.name}</div>
        <h1 className="mt-2 page-title">MTG sealed winners &amp; losers: {name.toLowerCase()}</h1>
        <p className="page-lead mt-3">
          {data.held ? (
            <>
              Of {data.compared.toLocaleString("en")} Magic sealed products in stock at two or more {r.adjective} stores on both {from} and {to},{" "}
              these moved most. Each is the cheapest in-stock price on the day, {MIN_PCT}% or more either way; it says what the shelves did, not why or where
              they go next.
            </>
          ) : (
            <>This week is older than the daily price history MTG Compare keeps, so its moves can no longer be shown.</>
          )}
        </p>
      </header>

      {data.held && (
        <>
          <Section id="winners" title="Winners" kicker={`Biggest rises, ${from} to ${to}`}>
            {data.winners.length ? <MoverRows items={data.winners} r={r} ago={`on ${from}`} buy /> : <Empty>No product rose by {MIN_PCT}% or more this week.</Empty>}
          </Section>
          <Section id="losers" title="Losers" kicker={`Biggest falls, ${from} to ${to}`}>
            {data.losers.length ? <MoverRows items={data.losers} r={r} ago={`on ${from}`} buy /> : <Empty>No product fell by {MIN_PCT}% or more this week.</Empty>}
          </Section>
        </>
      )}

      <nav className="mt-10 flex flex-wrap gap-x-6 gap-y-3" aria-label="Other weeks">
        {older != null && (
          <Link href={editionPath(r.region, older)} prefetch={false} className="btn-ghost min-h-11 px-5">
            <span aria-hidden="true">←</span> {editionName(older)}
          </Link>
        )}
        {newer != null && (
          <Link href={editionPath(r.region, newer)} prefetch={false} className="btn-ghost min-h-11 px-5">
            {editionName(newer)} <span aria-hidden="true">→</span>
          </Link>
        )}
        <Link href={`/${r.region}/winners-losers`} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
          Every week
        </Link>
      </nav>

      {/* The same list, by email every Friday (RiftCompare's weekly email; components/WeeklyDropsBox.tsx). */}
      {weeklyBoxLive() && <WeeklyDropsBox site={ALERT_SITE_KEY} region={r.market} siteName="MTG Compare" placement="winners-losers" className="mt-10 max-w-2xl" buttonClassName="btn-primary min-h-11" />}

      <p className="mt-10 max-w-3xl text-sm text-muted">
        Up to {EDITION_TAKE} a side. Prices exclude shipping; a move needs two or more stores in stock on both days and is left out above 50% (usually a misfiled
        listing). Today&rsquo;s moves are on{" "}
        <Link href={`/${r.region}/price-moves`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
          price moves
        </Link>
        .
      </p>
      {ld.map((x, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(x) }} />
      ))}
    </div>
  );
}
