import { CaseShelf } from "@/components/CaseBuy";
import { caseBuysOf } from "@/lib/case-buy";
import { TitleAds } from "@/components/TitleAds";
import { MoreRow } from "@/components/MoreRow";
import { isPreorderSet } from "@/lib/release";
import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { Ago } from "@/components/Ago";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NoPreFooter } from "@/components/Ebay";
import { EbayStrip } from "@/components/EbayStrip";
import { Fold, Folds } from "@/components/Fold";
import { Icon } from "@/components/Icon";
import { StockFilter } from "@/components/StockFilter";
import { PageFan } from "@/components/home/PageFan";
import { TypeArt } from "@/components/list/TypeArt";
import { ProductGrid } from "@/components/ProductGrid";
import { Empty, Section } from "@/components/Section";
import { lastCheckedAt, marketsWithType } from "@/lib/data";
import { gridPageHasRoomForFooter } from "@/lib/ebay-ads";
import { dayMonthYear, money, plural, timeAgo } from "@/lib/format";
import { dealsAnchor, shortDate, titleText, typeMsrpFact, typeName, typePacksFact, typePerPackRows } from "@/lib/hub-copy";
import { typeCopyIndexable } from "@/lib/index-tiers";
import { typeIndexRows, typePageData, typeLabelsInMarket } from "@/lib/hub-data";
import { regionOfMarket, regionOrNotFound, type Market, type RegionInfo } from "@/lib/regions";
import { RRP_NOTE } from "@/lib/rrp";
import { PRODUCT_TYPES, TYPE_BY_SLUG } from "@/lib/sealed-title";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { fitDescription, seoCopy, seoTitleText } from "@/lib/seo-titles";
import { SET_BY_CODE } from "@/lib/sets";
import { SITE_NAME } from "@/lib/site";
import { TYPE_ABOUT } from "@/lib/type-about";
import { ReturnCard } from "@/components/ReturnCard";
import { rankedGuideFor } from "@/content/guides";
import { RegionLine } from "@/components/RegionLine";

// Rendered per request and kept by Vercel's CDN for a day (next.config.js, CDN_PAGES), never ISR: an ISR write
// costs about twenty renders, and the data only changes with a release, which empties the CDN anyway.
export const dynamic = "force-dynamic";

// At most 72 product rows (the 48 cheapest open, the 24 most-listed sold out) and one count: US Collections alone have ~530 open
// products, and the page used to render every one (2.6 MB of HTML). The rest is one tap away on the browse page's filtered view.
const getData = cache((market: Market, typeLabel: string) => typePageData(market, typeLabel));

// The strip above the footer only where two strips stay under a quarter of the page on a desktop (the §C4 density ceiling).
const FOOTER_STRIP_MIN = 12;

export async function generateMetadata({ params }: { params: { region: string; type: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const t = TYPE_BY_SLUG.get(params.type);
  if (!t) return {};
  const d = await getData(r.market, t.label);
  const total = d.openCount + d.soldCount;
  const from = d.open[0]?.lowestPriceCents ?? null;
  const first = d.open[0];
  const sample = first && from && !isPreorderSet(first.setCode)
    ? `${first.name} from ${money(from, r.market)} in ${r.inName}. Compare ${total} MTG ${t.label.toLowerCase()} by price and availability before shipping.`
    : "";
  // Nothing of the type here: every sealed product here (a 307, because a store may list one again; it was a 404 until 2026-12-22, and
  // an empty 200 before that). Otherwise advertise only the regions that list the type (their copies are the indexable ones).
  if (!total) redirect(`/${r.region}/sealed`);
  // A copy on TYPE_NOINDEX_IN (the 2026-11-30 page scorecard) is noindex, left out of every other copy's hreflang and of the sitemap.
  const indexable = typeCopyIndexable(t.slug, r.region);
  const regions = (await marketsWithType(t.label)).map(regionOfMarket).filter((x): x is RegionInfo => !!x).filter((x) => typeCopyIndexable(t.slug, x.region));
  const title = seoCopy.typeTitle(t, r, d.openCount, from);
  return {
    ...pageMeta({
      title: titleText(title),
      description: sample && sample.length <= 160 ? sample : seoCopy.typeDescription(t, r, { open: d.openCount, total }, from),
      path: `/${r.region}/type/${t.slug}`,
      alternates: indexable ? regionAlternates(r.region, `/type/${t.slug}`, regions) : undefined,
      noindex: !indexable,
    }),
    title,
  };
}

export default async function TypePage({ params }: { params: { region: string; type: string } }) {
  const r = regionOrNotFound(params.region);
  const t = TYPE_BY_SLUG.get(params.type);
  if (!t) notFound();
  const [{ open, sold, openCount, soldCount, tcgOnly: noStore }, checked] = await Promise.all([getData(r.market, t.label), lastCheckedAt(r.market)]);
  const total = openCount + soldCount;
  if (!total) redirect(`/${r.region}/sealed`);
  // Store counts never include TCGplayer: in the US it is named separately.
  // Outside the US nothing is TCGplayer-only: listedStores is 0 there only when
  // no store but a dormant one lists the product (importer.ts, dormantStores).
  const tcgOnly = r.market === "US" ? noStore : 0;
  const byStores = total - tcgOnly;
  const name = typeName(t);
  const from = open[0]?.lowestPriceCents ?? null;
  const path = `/${r.region}/type/${t.slug}`;
  const seeAll = `/${r.region}/sealed?type=${t.slug}&stock=in`;
  const more = openCount > open.length;
  const perPack = typePerPackRows(t.label, open);
  const packs = typePacksFact(t.key);
  const msrp = typeMsrpFact(t.key, r.market);
  // "Which one should I buy?": the guide that ranks this type here, where there is one (content/guides/ranked.ts).
  const best = rankedGuideFor(t.key, r.region);
  // The other types; the three case types only from a case page (they are niche, and the row is long enough without them).
  const isCase = (x: { slug: string }) => x.slug.endsWith("-cases");
  const [listedTypes, indexAll] = await Promise.all([typeLabelsInMarket(r.market), typeIndexRows(r.market, t.label)]);
  // The type's strong products with no set (lib/hub-data.ts typeIndexRows) that the grids above do not show: no set page links
  // them, so this list keeps each within two clicks of the region home (the indexing round, 2026-10-25).
  const shown = new Set([...open, ...sold].map((p) => p.slug));
  const index = indexAll.filter((x) => !shown.has(x.slug));
  const siblings = PRODUCT_TYPES.filter((x) => x.slug !== t.slug && (!isCase(x) || isCase(t)) && listedTypes.has(x.label));
  const caseShelf = isCase(t) ? await caseBuysOf(open, r.region, "cases") : [];
  // The type's own listings (cascade: generic sealed Pokémon) as an image strip; with none to list, the compact CTA row. It sits on a row of
  // its own after the first products (ProductGrid `strip`), so the products come first.
  const strip = (
    <EbayStrip
      region={r.region}
      context={`type:${t.slug}`}
      placement="listings-type"
      headings={{ type: `${name} on eBay`, sealed: "Sealed Magic on eBay" }}
      search={{ kind: "sealed", query: t.label, label: `Search ${name} on eBay` }}
    />
  );
  const ld = itemListJsonLd({
    name: `${name} in ${r.inName}`,
    path,
    items: [...open, ...sold].map((p) => ({ path: `/${r.region}/p/${p.slug}`, name: p.name })),
  });
  return (
    <div className="page py-8">
      {!(gridPageHasRoomForFooter(open.length + sold.length) && open.length + sold.length >= FOOTER_STRIP_MIN) && <NoPreFooter />}
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: t.plural }]} />
      <div className="page-fan-host list-head">
        <PageFan srcs={[...open].sort((a, b) => b.inStockStores - a.inStockStores).map((p) => p.imageUrl)} />
      <h1 className="page-title">
        {name} in {r.inName}
      </h1>

      {/* One line of facts, then the products (the minimal look, 2026-11-13): the intro and the facts sat between the headline
          and the grid; they are under it now, one line until opened (the fold at the end of the page). */}
      <p className="mt-3 text-sm text-muted">
        {from != null && open[0] && (
          <>
            The lowest {isPreorderSet(open[0].setCode) ? "pre-order" : "in-stock"} price {SITE_NAME} found in {r.inName}
            {checked && (
              <>
                {" "}
                on <span data-checked-date="">{dayMonthYear(checked)}</span>
              </>
            )}{" "}
            is{" "}
            <Link href={`/${r.region}/p/${open[0].slug}`} prefetch={false} className="font-semibold text-ink underline underline-offset-2 hover:text-brand">
              {money(from, r.market)} {r.currency} for {open[0].name}
            </Link>.{" "}
          </>
        )}
        <b className="text-ink">{openCount}</b> in stock · {byStores} listed by {r.adjective} stores
        {tcgOnly > 0 && <>, {tcgOnly} more only on TCGplayer</>}
        {checked && (
          <>
            {" "}
            · prices checked <Ago iso={checked.toISOString()} initial={timeAgo(checked)} />
            {from == null && (
              <>
                {" "}
                (<span data-checked-date="">{dayMonthYear(checked)}</span>)
              </>
            )}
          </>
        )}
        {best && (
          <>
            {" "}
            ·{" "}
            <Link href={`/${r.region}/guides/${best.slug}`} prefetch={false} className="font-semibold text-ink underline underline-offset-2 hover:text-brand">
              the best ones to buy, ranked
            </Link>
          </>
        )}
      </p>
      <RegionLine />
      <TitleAds />
      {perPack.length >= 2 && perPack[0].p.slug !== open[0]?.slug && (
        <Link prefetch={false} href={`/${r.region}/p/${perPack[0].p.slug}`}
          className="mt-2 inline-flex min-h-11 flex-wrap items-center gap-x-2 text-sm font-semibold text-ink hover:underline">
          <span>Lowest per pack{isPreorderSet(perPack[0].p.setCode) ? " (pre-order)" : ""}{more ? ` among the ${open.length} cheapest` : ""} · {perPack[0].p.name}</span>
          <span className="tabular text-open">{money(perPack[0].perPack, r.market)} per pack · {money(perPack[0].p.lowestPriceCents, r.market)} total →</span>
        </Link>
      )}

      </div>

      <nav aria-label="Other product types" className="mt-5">
        {/* One row that scrolls sideways at every width: a wrapping row changes its line count when the web font arrives. */}
        <MoreRow>
          <ul className="scroller type-row">
            {siblings.map((x) => (
              <li key={x.slug}>
                <Link href={`/${r.region}/type/${x.slug}`} prefetch={false} className="type-pill">
                  <TypeArt type={x.slug} /> {x.plural}
                </Link>
              </li>
            ))}
          </ul>
        </MoreRow>
      </nav>
      {/* Cases with their buy buttons before the list (owner, 2026-12-31: "a big push for big ticket items worth $600+ like cases"). */}
      <CaseShelf title="Popular cases to buy today" cases={caseShelf} region={r.region} page="cases" className="mt-6" />

      {/* "In stock only", on by default (components/StockFilter): the sold-out list is in the HTML, hidden until the filter is off. */}
      <StockFilter
        className="mt-4"
        soldCount={sold.length}
        soldLabel="sold out everywhere"
        soldOut={
          sold.length > 0 ? (
            <Section title="Sold out everywhere" kicker={`Listed, but no store${r.market === "US" ? " or TCGplayer seller" : ""} has them right now`}>
          <ProductGrid products={sold} region={r.region} />
          {soldCount > sold.length && (
            <p className="mt-4 text-sm text-muted">
              The {sold.length} listed by the most stores, of {soldCount} sold out.
            </p>
          )}
        </Section>
          ) : null
        }
      >
      <Section id="in-stock" title="In stock now" kicker={more ? `Cheapest first · ${open.length} of ${openCount}` : "Cheapest first"} className="mt-8 sm:mt-10">
        {open.length ? (
          <>
            {/* Boxes and cases W4 step 2: "Still looking at …?" for a returning visitor, from 2 Jan, bx-only (components/ReturnCard.tsx). */}
            <ReturnCard />
            <ProductGrid products={open} region={r.region} eager={4} tiles="type" strip={strip} />
            <div className="mt-8 flex flex-wrap justify-center gap-3 sm:mt-10">
              {more && (
                <Link href={seeAll} prefetch={false} className="btn-ghost min-h-11 px-6">
                  See all {openCount} in stock <Icon name="arrow-right" size={18} />
                </Link>
              )}
              <Link href={`/${r.region}/deals#${dealsAnchor(t.slug)}`} prefetch={false} className="btn-ghost min-h-11 px-6">
                Deals on {t.plural} today <Icon name="arrow-right" size={18} />
              </Link>
            </div>
          </>
        ) : (
          <>
            <Empty actions={[{ href: `/${r.region}/sealed?stock=in`, label: "Everything in stock" }]}>Nothing of this type is in stock in {r.inName} right now.</Empty>
            <div className="mt-4 empty:hidden">{strip}</div>
          </>
        )}
      </Section>

      </StockFilter>

      {perPack.length >= 2 && (
        <Section id="per-pack" title="Cheapest per pack" kicker={more ? `Among the ${open.length} cheapest in stock` : "In stock now"}>
          <div className="card max-w-3xl overflow-hidden">
            <table className="w-full table-fixed text-sm">
              <caption className="sr-only">
                {name}: the lowest price per booster pack in {r.inName} today
              </caption>
              <thead className="border-b border-line bg-raised text-left text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">
                    Product
                  </th>
                  <th scope="col" className="w-24 px-3 py-2.5 text-right sm:w-32">
                    Per pack
                  </th>
                  <th scope="col" className="w-24 px-4 py-2.5 text-right sm:w-36">
                    Price
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {perPack.map(({ p, packs: n, perPack: each }) => (
                  <tr key={p.slug} className="hover:bg-raised">
                    <td className="relative px-4 py-3">
                      {/* One product per set for a set type (a booster box, an ETB): the set names it. Otherwise the product's own name.
                          The link's target is the whole cell (::after), so the name and the line under it sit together whether the
                          name takes one line or two: a 44px box around the name alone left a gap under short names and none under long ones. */}
                      <Link href={`/${r.region}/p/${p.slug}`} prefetch={false} className="block font-semibold leading-snug after:absolute after:inset-0 after:content-[''] hover:text-brand">
                        <span className="line-clamp-2">{t.kind === "set" && setOf(p.setCode) ? setOf(p.setCode)!.name : p.name}</span>
                      </Link>
                      <span className="mt-0.5 block text-xs text-muted">
                        {t.kind === "set" && setOf(p.setCode) ? `${setOf(p.setCode)!.series} · ${shortDate(setOf(p.setCode)!.releaseDate)}` : (setOf(p.setCode)?.name ?? "")}
                      </span>
                    </td>
                    <td className="tabular px-3 py-3 text-right font-display text-base font-extrabold">{money(each, r.market)}</td>
                    <td className="tabular px-4 py-3 text-right">
                      {money(p.lowestPriceCents, r.market)}
                      <span className="block text-xs text-muted">{plural(n, "pack")}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">Listed price divided by the booster packs inside; promos, sleeves and dice are not priced in, and shipping is excluded.</p>
        </Section>
      )}

      {index.length > 0 && (
        <section aria-labelledby="type-index-h" className="mt-16 sm:mt-20">
          <h2 id="type-index-h" className="font-display text-2xl font-bold tracking-tight">
            More {t.plural.toLowerCase()} in {r.inName}, A to Z
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">Not part of a numbered set, so not on any set page: each with its cheapest in-stock price today.</p>
          <ul className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {index.map((x) => (
              <li key={x.slug} className="flex min-h-8 min-w-0 items-baseline justify-between gap-3 border-b border-line/60 py-1">
                <Link href={`/${r.region}/p/${x.slug}`} prefetch={false} className="min-w-0 truncate font-semibold hover:text-brand hover:underline">
                  {x.name}
                </Link>
                <span className="tabular shrink-0 text-muted">{x.inStockStores > 0 && x.lowestPriceCents != null ? money(x.lowestPriceCents, r.market) : "sold out"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* The reading matter, under the products: in the HTML either way, one line until opened (components/Fold.tsx). */}
      <Folds label={`About ${t.plural}`}>
        <Fold id="about-h" title={`About ${t.plural}`}>
          <p className="max-w-3xl leading-7 text-muted">{TYPE_ABOUT[t.slug]}</p>
          <dl className="mt-4 grid max-w-3xl gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
            <dt className="text-muted">Booster packs inside</dt>
            <dd className="font-semibold">{packs ?? "Varies by product"}</dd>
            {msrp && (
              <>
                <dt className="text-muted">US MSRP</dt>
                <dd className="font-semibold">
                  {msrp}
                  <span className="block text-xs font-normal text-muted">{RRP_NOTE}</span>
                </dd>
              </>
            )}
            <dt className="text-muted">Listed in {r.inName}</dt>
            <dd className="font-semibold">
              {plural(total, "product")}, {openCount} in stock today
            </dd>
          </dl>
        </Fold>
      </Folds>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
    </div>
  );
}

function setOf(code: string | null) {
  return code ? SET_BY_CODE.get(code) ?? null : null;
}
