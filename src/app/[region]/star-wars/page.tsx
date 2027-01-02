import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StarWarsAlert, StarWarsClicks } from "@/components/StarWarsAlert";
import { StockRow } from "@/components/StockRow";
import { money, plural } from "@/lib/format";
import { formatRelease, isPreorderSet } from "@/lib/release";
import { regionOrNotFound } from "@/lib/regions";
import { faqJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { ANNOUNCED, STAR_WARS_FAQ, STAR_WARS_INDEXED, STAR_WARS_PATH, starWarsIndexed, UB_TABLE_TYPES } from "@/lib/star-wars";
import { starWarsHubData } from "@/lib/star-wars-data";
import { RegionLine } from "@/components/RegionLine";

// /<region>/star-wars: the MTG x Star Wars hub (lib/star-wars.ts has the rules and why). Rendered per request and kept by Vercel's
// CDN (next.config.js CDN_PAGES), never ISR; reads no cookie or header.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const indexed = starWarsIndexed(r.region);
  return pageMeta({
    title: `MTG Star Wars: pre-orders, release date and prices in ${r.inName}`,
    description: `Magic: The Gathering x Star Wars, announced 8 Dec 2026 for 2027: what is confirmed, when pre-orders open at ${r.adjective} stores (free email alert), and what the last Universes Beyond booster boxes cost today.`,
    path: `/${r.region}${STAR_WARS_PATH}`,
    alternates: indexed ? regionAlternates(r.region, STAR_WARS_PATH, STAR_WARS_INDEXED) : undefined,
    noindex: !indexed,
  });
}

export default async function StarWarsHub({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const data = await starWarsHubData(r.market);
  const faq = STAR_WARS_FAQ(r.inName, data.unfiledStores);
  const live = data.sets.find((s) => s.products.length);
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { href: `/${r.region}/releases`, label: "Release calendar" }, { label: "MTG Star Wars" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Universes Beyond · {r.name}</div>
        <h1 className="mt-2 page-title">Magic: The Gathering Star Wars: pre-orders and prices in {r.inName}</h1>
        <p className="page-lead mt-3">
          Lucasfilm and Wizards of the Coast announced Star Wars for Magic on {formatRelease(ANNOUNCED.on)}, with the first set in 2027. No set name, release date, product list or price
          has been announced yet. When stores in {r.inName} open priced pre-orders, this page compares them, and we can email you the day it happens.
        </p>
        <RegionLine />
        <TitleAds />
      </header>

      <section className="mt-6 max-w-2xl" aria-label="Pre-order alert">
        <StarWarsAlert region={r.market} regionName={r.inName} />
      </section>

      {live ? (
        <section className="mt-10" aria-labelledby="sw-products">
          <h2 id="sw-products" className="font-display text-xl font-bold tracking-tight">
            {live.name}: {isPreorderSet(live.code) ? "pre-orders" : "prices"} in {r.inName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Release {formatRelease(live.releaseDate)} ·{" "}
            <Link href={`/${r.region}/sets/${live.slug}`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
              Every {live.name} product
            </Link>
          </p>
          <ol className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {live.products.slice(0, 12).map((p) => (
              <li key={p.slug} data-sw={`set:${live.code}`}>
                <StockRow p={p} r={r} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="mt-10 max-w-3xl" aria-labelledby="sw-facts">
        <h2 id="sw-facts" className="font-display text-xl font-bold tracking-tight">
          What is confirmed
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
          {ANNOUNCED.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Not announced yet: {ANNOUNCED.notYet.join(", ")}. Release date: <strong>Date not announced</strong>. Source:{" "}
          <a href={ANNOUNCED.sourceUrl} rel="noopener" target="_blank" className="underline">
            {ANNOUNCED.source}
          </a>
          .
        </p>
        {!live && (
          <p className="mt-3 text-sm">
            {data.unfiledStores > 0
              ? `${plural(data.unfiledStores, `${r.adjective} store`)} we track already list Star Wars pre-orders, ahead of Wizards naming the set. We start comparing them once the set has its name, so every store's listing lands on the same product.`
              : `No ${r.adjective} store we track lists a Star Wars pre-order yet.`}
          </p>
        )}
      </section>

      {data.ub.some((row) => UB_TABLE_TYPES.some((t) => row.cells[t])) && (
        <section className="mt-10" aria-labelledby="sw-ub">
          <h2 id="sw-ub" className="font-display text-xl font-bold tracking-tight">
            What the last Universes Beyond sets cost in {r.inName} today
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            The closest real guide to Star Wars prices: the cheapest {r.adjective} price today for the recent Universes Beyond sets, from the stores we compare. Today&rsquo;s prices, not launch prices.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-semibold">Set</th>
                  <th className="py-2 pr-3 font-semibold">Released</th>
                  {UB_TABLE_TYPES.map((t) => (
                    <th key={t} className="py-2 pr-3 text-right font-semibold">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.ub.map((row) => (
                  <tr key={row.set.code} className="border-b border-line">
                    <td className="py-2 pr-3">
                      <Link href={`/${r.region}/sets/${row.set.slug}`} prefetch={false} className="font-semibold hover:text-brand">
                        {row.set.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-muted">{formatRelease(row.set.releaseDate)}</td>
                    {UB_TABLE_TYPES.map((t) => {
                      const c = row.cells[t];
                      return (
                        <td key={t} className="tabular py-2 pr-3 text-right">
                          {c ? (
                            <Link href={`/${r.region}/p/${c.slug}`} prefetch={false} data-sw={`ub:${row.set.code}`} className="font-semibold text-brand-strong hover:underline">
                              {money(c.cents, r.market)}
                            </Link>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-10 max-w-3xl" aria-labelledby="sw-faq">
        <h2 id="sw-faq" className="font-display text-xl font-bold tracking-tight">
          Questions
        </h2>
        <dl className="mt-3 space-y-4">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-sm text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
      <StarWarsClicks />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd(faq)) }} />
    </div>
  );
}
