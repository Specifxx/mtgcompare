import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { AnswerLead } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductRows } from "@/components/list/ProductRows";
import { Empty } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { olderAnswer } from "@/lib/answer-lines";
import { lastCheckedAt } from "@/lib/data";
import { plural } from "@/lib/format";
import { formatRelease } from "@/lib/release";
import { regionOrNotFound } from "@/lib/regions";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { olderCutoff, OLDER_MONTHS } from "@/lib/stock";
import { olderInStockData } from "@/lib/stock-data";
import { RegionLine } from "@/components/RegionLine";

// /<region>/out-of-print: older sets' booster boxes, bundles and Commander decks that independent stores still have in stock today,
// grouped by set, the sets most stores carry first (lib/stock.ts groupOlderInStock). "Older" is a release date OLDER_MONTHS or more
// ago (sets.ts): a fact of the calendar, not a claim that Wizards has stopped printing it, and the copy says no more than that.
// Rendered per request and kept by Vercel's CDN for a day (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

/** At most this many products per set on the page (its set page has the rest). */
const PER_SET = 6;
/** The first sets show photos, the rest are rows: a photo each made this page 37,000px long on a phone (2026-12-25). */
const TILE_SETS = 8;

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const groups = await olderInStockData(r.market);
  const title = seoCopy.oopTitle(r);
  return {
    ...pageMeta({
      title: seoTitleText(title),
      description: seoCopy.oopDescription(r, groups.length, groups.reduce((n, g) => n + g.stores, 0)),
      path: `/${r.region}/out-of-print`,
      alternates: regionAlternates(r.region, "/out-of-print"),
    }),
    title,
  };
}

export default async function OutOfPrintPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const today = new Date().toISOString().slice(0, 10);
  const [groups, checked] = await Promise.all([olderInStockData(r.market, today), lastCheckedAt(r.market)]);
  // Two of the older products most stores still have, from two sets: the first line under the heading.
  const line = olderAnswer(r, groups.map((g) => g.items[0]), checked);
  const path = `/${r.region}/out-of-print`;
  const shown = groups.flatMap((g) => g.items.slice(0, PER_SET));
  const ld = shown.length ? itemListJsonLd({ name: `Older Magic sets in stock in ${r.inName}`, path, items: shown.map((p) => ({ path: `/${r.region}/p/${p.slug}`, name: p.name, image: p.imageUrl })) }) : null;
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Older sets in stock" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Stock · {r.name}</div>
        <h1 className="mt-2 page-title">Older MTG sets still in stock in {r.inName}</h1>
        <p className="page-lead mt-3" data-answer="">
          <AnswerLead parts={line} />
          Booster boxes, bundles and Commander decks released more than {OLDER_MONTHS} months ago (before {formatRelease(olderCutoff(today))}) that {r.adjective} stores still have in stock,
          the sets most stores carry first. Their prices can move a lot; we say nothing about where they will go.
        </p>
        <RegionLine />
        <TitleAds />
      </header>
      {groups.length ? (
        <div className="mt-8 grid gap-10">
          {groups.map((g, n) => (
            <section key={g.set.code} aria-labelledby={`set-${g.set.code}`}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id={`set-${g.set.code}`} className="font-display text-xl font-bold tracking-tight">
                  <Link href={`/${r.region}/sets/${g.set.slug}`} prefetch={false} className="hover:text-brand">
                    {g.set.name}
                  </Link>
                </h2>
                <span className="text-sm text-muted">
                  Released {formatRelease(g.set.releaseDate)} · {plural(g.items.length, "product")} in stock
                </span>
              </div>
              {n < TILE_SETS ? (
                <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
                  {g.items.slice(0, PER_SET).map((p) => (
                    <li key={p.slug}>
                      <StockRow p={p} r={r} />
                    </li>
                  ))}
                </ol>
              ) : (
                <ProductRows products={g.items.slice(0, PER_SET)} region={r.region} />
              )}
              {g.items.length > PER_SET && (
                <Link href={`/${r.region}/sets/${g.set.slug}`} prefetch={false} className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-brand-strong hover:underline">
                  All {g.items.length} in stock from {g.set.name} →
                </Link>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <Empty actions={[{ href: `/${r.region}/sets`, label: "Every set" }]}>No {r.adjective} store we track has an older set&rsquo;s booster box, bundle or Commander deck in stock today.</Empty>
        </div>
      )}
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </div>
  );
}
