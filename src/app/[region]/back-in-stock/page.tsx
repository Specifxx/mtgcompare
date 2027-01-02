import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import { AnswerLine } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductRail } from "@/components/ProductRail";
import { Empty, Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { WebPushButton } from "@/components/WebPushButton";
import { restockAnswer } from "@/lib/answer-lines";
import { lastCheckedAt } from "@/lib/data";
import { newlyTracked, digestCopy } from "@/lib/deals";
import { isoOfDay } from "@/lib/price-history";
import { formatRelease } from "@/lib/release";
import { regionOrNotFound } from "@/lib/regions";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { BACK_DAYS, MIN_DAYS_BACK } from "@/lib/stock";
import { backInStockData } from "@/lib/stock-data";
import { storesInMarket } from "@/lib/stores";
import { RegionLine } from "@/components/RegionLine";

// /<region>/back-in-stock: products the daily price history (lib/price-history.ts) shows with nothing open in one snapshot and in
// stock in a later one, within the last week, and still in stock in the latest (lib/stock.ts backInStock). Under two days of
// snapshots it says so and shows nothing. Below it, what MTG Compare started tracking lately (deals.ts newlyTracked), labelled as
// exactly that. Rendered per request and kept by Vercel's CDN for a day (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

/** At most this many returns are listed (lib/stock-data.ts backInStockData). */
const BACK_SHOWN = 48;

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const { items } = await backInStockData(r.market);
  const title = seoCopy.backTitle(r);
  return {
    ...pageMeta({ title: seoTitleText(title), description: seoCopy.backDescription(r, items.length), path: `/${r.region}/back-in-stock`, alternates: regionAlternates(r.region, "/back-in-stock") }),
    title,
  };
}

export default async function BackInStockPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const [data, fresh, checked] = await Promise.all([backInStockData(r.market, BACK_SHOWN), newlyTracked(r.market, 12), lastCheckedAt(r.market)]);
  const path = `/${r.region}/back-in-stock`;
  const ld = data.items.length ? itemListJsonLd({ name: `Back in stock in ${r.inName}`, path, items: data.items.map(({ card }) => ({ path: `/${r.region}/p/${card.slug}`, name: card.name, image: card.imageUrl })) }) : null;
  const latest = data.through != null ? formatRelease(isoOfDay(data.through)) : null;
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Back in stock" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Stock · {r.name}</div>
        <h1 className="mt-2 page-title">Back in stock in {r.inName}</h1>
        <AnswerLine
          parts={data.enough ? restockAnswer(r, data.items.map(({ card, back }) => ({ card, day: isoOfDay(back.day) })), BACK_DAYS, data.items.length >= BACK_SHOWN) : []}
          stores={storesInMarket(r.market).length}
          adjective={r.adjective}
          checked={checked}
        />
        <p className="mt-2 text-sm text-muted">
          Listed here: sold out at every {r.adjective} store in one daily check, in stock now. TCGplayer is shown apart. Stock moves fast: the store&rsquo;s own page is final.
        </p>
        <p className="mt-2 text-sm text-muted">
          {data.days > 0 ? `From MTG Compare's daily snapshots: ${data.days} ${data.days === 1 ? "day" : "days"} so far${latest ? `, the latest ${latest}` : ""}.` : "MTG Compare's daily snapshots are not available right now."}
        </p>
        {r.market === "US" && <WebPushButton topic="restock" className="mt-4" />}
        <RegionLine />
        <TitleAds />
      </header>

      <Section id="back" title="Back in stock" kicker={data.enough ? `Last ${BACK_DAYS} days` : undefined}>
        {!data.enough ? (
          <Empty actions={[{ href: `/${r.region}/sealed?stock=in`, label: "Everything in stock" }, { href: `/${r.region}/out-of-print`, label: "Older sets in stock" }]}>
            Not enough history yet: this list needs at least {MIN_DAYS_BACK} daily snapshots, and MTG Compare has {data.days}. It fills in by itself as the days are recorded.
          </Empty>
        ) : data.items.length ? (
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {data.items.map(({ card, back }) => (
              <li key={card.slug}>
                <StockRow p={card} r={r} extra={<span className="text-[11px] text-muted">in stock again {formatRelease(isoOfDay(back.day))}</span>} />
              </li>
            ))}
          </ol>
        ) : (
          <Empty actions={[{ href: `/${r.region}/sealed?stock=in`, label: "Everything in stock" }, { href: `/${r.region}/out-of-print`, label: "Older sets in stock" }]}>
            Nothing came back into stock at a {r.adjective} store in the last {BACK_DAYS} days of snapshots.
          </Empty>
        )}
      </Section>

      <Section id="new" title="Newly listed" kicker="Recently added">
        <p className="-mt-2 mb-4 max-w-2xl text-sm text-muted">{digestCopy.newLabel}.</p>
        {fresh.length ? (
          <ProductRail products={fresh} region={r.region} label="Newly listed" />
        ) : (
          <Empty actions={[{ href: `/${r.region}/releases`, label: "Upcoming releases" }]}>MTG Compare hasn&rsquo;t started tracking anything new in {r.inName} in the last 14 days.</Empty>
        )}
      </Section>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </div>
  );
}
