import type { Metadata } from "next";
import { cache } from "react";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { MoverRows } from "@/components/MoversBox";
import { WeeklyDropsBox } from "@/components/WeeklyDropsBox";
import { ALERT_SITE_KEY } from "@/lib/alert-feed";
import { weeklyBoxLive } from "@/lib/weekly-box";
import { regionOrNotFound, type Market } from "@/lib/regions";
import { pageMeta, regionAlternates } from "@/lib/seo";
import { winnersData } from "@/lib/stock-data";
import { editionName, editionPath } from "@/lib/winners";

// /<region>/winners-losers: every week's named post, newest first, with the latest week's top three each way (lib/winners.ts).
// Rendered per request and kept a day by Vercel's CDN (CDN_PAGES), never ISR.
export const dynamic = "force-dynamic";

const getLatest = cache((market: Market) => winnersData(market, null));

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const data = await getLatest(r.market);
  return pageMeta({
    title: `MTG sealed winners & losers, every week (${r.name})`,
    description: `Each week's biggest Magic sealed price rises and falls in ${r.inName}, from MTG Compare's daily store snapshots. A new week every Friday.`,
    path: `/${r.region}/winners-losers`,
    alternates: regionAlternates(r.region, "/winners-losers"),
    image: data.winners[0] ? `/og/p/${r.region}/${data.winners[0].card.slug}` : null,
    noindex: !data.indexable,
  });
}

export default async function WinnersIndex({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const data = await getLatest(r.market);
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Winners & losers" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Weekly · {r.name}</div>
        <h1 className="mt-2 page-title">MTG sealed winners &amp; losers</h1>
        <p className="page-lead mt-3">
          Every Friday, the Magic sealed products whose cheapest in-stock price in {r.inName} rose or fell most in the week to Thursday, from our daily snapshots of{" "}
          {r.adjective} stores. Nothing estimated, no predictions.
        </p>
      </header>
      {data.day == null ? (
        <div className="mt-8">
          <Empty actions={[{ href: `/${r.region}/price-moves`, label: "Price moves" }]}>The first week fills in once MTG Compare has eight days of snapshots.</Empty>
        </div>
      ) : (
        <>
          <Section title={editionName(data.day)} kicker="Latest week" href={editionPath(r.region, data.day)} linkLabel="Read the week">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Winners</h3>
                {data.winners.length ? <MoverRows items={data.winners.slice(0, 3)} r={r} ago="a week before" buy /> : <Empty>No product rose by 5% or more.</Empty>}
              </div>
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Losers</h3>
                {data.losers.length ? <MoverRows items={data.losers.slice(0, 3)} r={r} ago="a week before" buy /> : <Empty>No product fell by 5% or more.</Empty>}
              </div>
            </div>
          </Section>
          <Section title="Every week">
            <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {data.days.map((d) => (
                <li key={d}>
                  <Link href={editionPath(r.region, d)} prefetch={false} className="font-semibold text-brand-strong hover:underline">
                    {editionName(d)}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
      {weeklyBoxLive() && <WeeklyDropsBox site={ALERT_SITE_KEY} region={r.market} siteName="MTG Compare" placement="winners-losers" className="mt-10 max-w-2xl" buttonClassName="btn-primary min-h-11" />}
    </div>
  );
}
