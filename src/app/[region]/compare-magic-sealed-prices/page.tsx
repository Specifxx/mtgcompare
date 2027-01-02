import { TitleAds } from "@/components/TitleAds";
import Link from "@/components/Link";
import type { Metadata } from "next";
import { Ago } from "@/components/Ago";
import { AnswerLead } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductGrid } from "@/components/ProductGrid";
import { Section } from "@/components/Section";
import { loadComparePage } from "@/lib/compare-magic-sealed-page";
import { money, plural, timeAgo } from "@/lib/format";
import { homeLine } from "@/lib/home-line";
import { regionOrNotFound } from "@/lib/regions";
import { faqJsonLd, itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { RegionLine } from "@/components/RegionLine";

// The "Compare Magic sealed prices" landing page: the search intent the home
// page's H1 already names, as its own page. One route per region, the US copy
// canonical / x-default (seo.ts regionAlternates), following the region-page
// pattern and DexCompare's /<region>/compare-pokemon-card-prices page. Every
// number is today's, from the site's own data (lib/compare-magic-sealed-page.ts);
// nothing is invented, and no section lists a product with no price. Sealed
// only: "card prices" on this site already means singles (/card-prices).
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const data = await loadComparePage(r.market);
  const title = seoCopy.compareTitle(r);
  return {
    ...pageMeta({
      title: seoTitleText(title),
      description: seoCopy.compareDescription(r, data.storeCount, data.overview.inStock),
      path: `/${r.region}/compare-magic-sealed-prices`,
      alternates: regionAlternates(r.region, "/compare-magic-sealed-prices"),
    }),
    title,
  };
}

export default async function CompareMagicSealedPricesPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const data = await loadComparePage(r.market);
  // Today's answer first: the box most shoppers here want, at the cheapest store that has it (lib/home-line.ts).
  const line = await homeLine(r).catch(() => []);
  const { overview } = data;
  const topPopular = data.popular[0] ?? null;
  const faq = [
    {
      q: `Which Magic sealed products are most popular in ${r.inName} today?`,
      a: topPopular
        ? `${topPopular.name} is the most opened and bought here right now, from ${money(topPopular.lowestPriceCents, r.market)}. The list above is ranked by what shoppers here viewed and clicked in the last 28 days, not by price.`
        : `No sealed product has enough views or clicks to rank in ${r.inName} yet. The browse page lists everything in stock instead.`,
    },
    {
      q: "Do prices include shipping?",
      a: `No. Prices are each store's listed price in ${r.currency}, and shipping is shown beside a price where the store's own checkout has been measured. ${r.taxNote}`,
    },
    {
      q: "How many stores does MTG Compare check?",
      a: `${plural(data.storeCount, `${r.adjective} store`)} list Magic sealed products here${r.market === "US" ? ", plus TCGplayer's marketplace" : ""}. No store pays to be listed or to rank higher.`,
    },
    {
      q: "How often are prices checked?",
      a: overview.lastChecked
        ? `About every six hours; the last check was ${timeAgo(overview.lastChecked)}. A price is only as fresh as its store's last read, and each row says when that was.`
        : "About every six hours. A price is only as fresh as its store's last read, and each row says when that was.",
    },
  ];
  return (
    <div className="page py-8">
      {data.popular.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(
              itemListJsonLd({
                name: `Compare Magic sealed prices in ${r.inName}`,
                path: `/${r.region}/compare-magic-sealed-prices`,
                items: data.popular.slice(0, 12).map((p) => ({ path: `/${r.region}/p/${p.slug}`, name: p.name, image: p.imageUrl })),
              }),
            ),
          }}
        />
      )}
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Compare Magic sealed prices" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Compare · {r.name}</div>
        <h1 className="mt-2 page-title">Compare Magic sealed prices in {r.inName}</h1>
        <p className="page-lead mt-3" data-answer="">
          <AnswerLead parts={line} />
          Today&rsquo;s sealed prices from {plural(data.storeCount, `${r.adjective} store`)}
          {r.market === "US" && " and TCGplayer"}: {overview.inStock.toLocaleString("en")} in stock, cheapest first, in {r.currency}.{" "}
          {overview.lastChecked && (
            <>
              Checked <Ago iso={overview.lastChecked.toISOString()} initial={timeAgo(overview.lastChecked)} />.
            </>
          )}
        </p>
        <RegionLine />
        <TitleAds />
      </header>

      {data.popular.length > 0 && (
        <Section title="Most popular right now" href={`/${r.region}/sealed`} linkLabel="All sealed products" className="mt-10">
          <p className="-mt-1 mb-5 text-sm text-muted">What shoppers here open and buy most, each at its lowest in-stock price.</p>
          <ProductGrid products={data.popular.slice(0, 8)} region={r.region} />
        </Section>
      )}

      {data.deals.length > 0 && (
        <Section title="Cheaper than most stores today" href={`/${r.region}/deals`} linkLabel="All deals" className="mt-16 sm:mt-20">
          <p className="-mt-1 mb-5 text-sm text-muted">At least 10% under the median of 3 or more stores that have it in stock.</p>
          <ProductGrid products={data.deals.slice(0, 8)} region={r.region} />
        </Section>
      )}

      {data.mostValuable.length > 0 && (
        <Section title="Highest-priced in stock" className="mt-16 sm:mt-20">
          <p className="-mt-1 mb-5 text-sm text-muted">The dearest sealed products open in {r.inName} today, cheapest first within each.</p>
          <ProductGrid products={data.mostValuable} region={r.region} />
        </Section>
      )}

      {data.sets.length > 0 && (
        <Section title="Compare by set" href={`/${r.region}/sets`} linkLabel="All sets" className="mt-16 sm:mt-20">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.sets.map(({ set, products, inStock }) => (
              <li key={set.code}>
                <Link href={`/${r.region}/sets/${set.slug}`} prefetch={false} className="chip min-h-11 w-full justify-between">
                  <span className="min-w-0 truncate">{set.name}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {inStock.toLocaleString("en")} in stock · {plural(products, "product")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Compare by market" className="mt-16 sm:mt-20">
        <p className="-mt-1 mb-5 text-sm text-muted">The same comparison in the other six markets, each in its own currency.</p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.markets
            .filter((m) => m.region.region !== r.region)
            .map((m) => (
              <li key={m.region.region}>
                <Link href={`/${m.region.region}/compare-magic-sealed-prices`} prefetch={false} className="chip min-h-11 w-full justify-between">
                  <span className="min-w-0 truncate">Magic sealed prices in {m.region.inName}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {m.inStock.toLocaleString("en")} in stock · {plural(m.stores, "store")}
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </Section>

      <Section title={`Questions about comparing Magic sealed prices in ${r.inName}`} className="mt-16 max-w-3xl sm:mt-20">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(faq)) }} />
        <div className="border-t border-line">
          {faq.map((f) => (
            <details key={f.q} className="faq">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </Section>
    </div>
  );
}
