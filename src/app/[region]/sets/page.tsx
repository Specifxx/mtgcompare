import { TitleAds } from "@/components/TitleAds";
import { MoreRow } from "@/components/MoreRow";
import Link from "@/components/Link";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageFan } from "@/components/home/PageFan";
import { Icon } from "@/components/Icon";
import { ListFilter } from "@/components/ListFilter";
import { plural } from "@/lib/format";
import { firstSetYear, nextSet, setsBySeries, shortDate, titleText } from "@/lib/hub-copy";
import { setCountsGrouped, setPhotos, type SetCount } from "@/lib/hub-data";
import { thumb } from "@/lib/images";
import { isPreorderSet } from "@/lib/release";
import { REGION_LIST, regionOrNotFound, type RegionInfo } from "@/lib/regions";
import { setsIndexIndexed } from "@/lib/index-tiers";
import { pageMeta, regionAlternates } from "@/lib/seo";
import { fitDescription, seoCopy, seoTitleText } from "@/lib/seo-titles";
import { SETS, type MtgSet } from "@/lib/sets";
import { slugify } from "@/lib/sealed-title";
import { RegionLine } from "@/components/RegionLine";

// Rendered per request and kept by Vercel's CDN for a day (next.config.js, CDN_PAGES), never ISR: an ISR write
// costs about twenty renders, and the data only changes with a release, which empties the CDN anyway.
export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { region: string } }): Metadata {
  const r = regionOrNotFound(params.region);
  const title = seoCopy.setsIndexTitle(r);
  const series = setsBySeries();
  return {
    ...pageMeta({
      title: titleText(title),
      description: fitDescription(
        `All ${SETS.length} English Magic: The Gathering sets in release order, from ${series[0].series} to ${series[series.length - 1].series} (${firstSetYear()} on), with release dates and what ${r.adjective} stores have in stock today.`,
        `All ${SETS.length} English Magic: The Gathering sets in release order since ${firstSetYear()}, with release dates and what ${r.adjective} stores have in stock today.`,
      ),
      path: `/${r.region}/sets`,
      alternates: regionAlternates(r.region, "/sets", REGION_LIST.filter((x) => setsIndexIndexed(x.region))),
      noindex: !setsIndexIndexed(r.region),
    }),
    title,
  };
}

export default async function SetsPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const counts = await setCountsGrouped(r.market);
  const photos = setPhotos(r.market);
  const groups = setsBySeries();
  const next = nextSet();
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Sets" }]} />
      <div className="page-fan-host list-head">
        <PageFan srcs={groups.flatMap((g) => g.sets).map((x) => photos.get(x.code))} />
      <h1 className="page-title">Magic: The Gathering sets in order</h1>
      <p className="page-lead mt-3">
        Every English-language set from {firstSetYear()} on, newest first, with its English release date and how much of its sealed
        product {r.adjective} stores have in stock today. A set links to its price comparison once a store we track lists it. Choosing one? See{" "}
        <Link href={`/${r.region}/guides/best-magic-sets-to-buy`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
          the best Magic sets to buy right now
        </Link>
        .
      </p>
      <RegionLine />
      <TitleAds />
      {next && (
        <p className="mt-4">
          <Link
            href={`/${r.region}/releases`}
            prefetch={false}
            className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink/30"
          >
            <Icon name="calendar" size={16} className="text-muted" />
            <span>
              Next set: {next.name} · {shortDate(next.releaseDate)}
            </span>
            <Icon name="arrow-right" size={16} />
          </Link>
        </p>
      )}

      </div>

      <ListFilter target="set-list" label="Filter sets" placeholder="Filter sets: name, series or year" />

      <nav aria-label="Series" className="mt-6">
        <MoreRow>
          <ul className="scroller -mx-4 gap-2 px-4 scroll-px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:[-webkit-mask-image:none] sm:[mask-image:none]">
            {groups.map((g) => (
              <li key={g.series}>
                <a href={`#${slugify(g.series)}`} className="chip min-h-10 whitespace-nowrap">
                  {g.series}
                  <span className="text-xs text-muted">{g.sets.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </MoreRow>
      </nav>

      <div id="set-list">
        {groups.map((g) => {
          const listed = g.sets.filter((s) => counts.has(s.code)).length;
          const from = g.sets[g.sets.length - 1].releaseDate.slice(0, 4);
          const to = g.sets[0].releaseDate.slice(0, 4);
          return (
            <section
              key={g.series}
              data-filter-group=""
              id={slugify(g.series)}
              aria-labelledby={`h-${slugify(g.series)}`}
              className="mt-12"
            >
              <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <h2 id={`h-${slugify(g.series)}`} className="font-display text-2xl font-bold tracking-tight">
                  {g.series}
                </h2>
                <p className="text-sm text-muted">
                  {plural(g.sets.length, "set")}, {from === to ? from : `${from}–${to}`} · {listed} listed in {r.inName}
                </p>
              </div>
              <ol className="set-wall">
                {g.sets.map((s) => (
                  <SetWallTile key={s.code} r={r} s={s} c={counts.get(s.code)} series={g.series} photo={photos.get(s.code)} />
                ))}
              </ol>
            </section>
          );
        })}
      </div>

      <p className="mt-10 max-w-2xl text-sm text-muted">
        English-language sets from {firstSetYear()} on, each with its English release date. Sub-sets with no sealed product of their own
        (promos, special guests, bonus sheets) are left out. Upcoming sets and pre-orders are on the{" "}
        <Link href={`/${r.region}/releases`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
          release calendar
        </Link>
        .
      </p>
    </div>
  );
}

/**
 * One set as a tile: a photo of its box on a lit plate with the set's logo over the corner (the logo alone, or its initials, where a
 * store photo is missing), its name, its English release date and what is buyable here. Linked only where a store lists it (an empty
 * set page is noindex).
 */
function SetWallTile({ r, s, c, series, photo }: { r: RegionInfo; s: MtgSet; c: SetCount | undefined; series: string; photo: string | undefined }) {
  const pre = isPreorderSet(s.code);
  const img = c ? thumb(photo, 200) : null;
  const body = (
    <>
      <span className="sw-art">
        {img ? (
          <img src={img} alt={`${s.name} sealed product`} width={200} height={200} loading="lazy" decoding="async" className="sw-photo" />
        ) : (
          !s.logo && <span aria-hidden="true">{initials(s.name)}</span>
        )}
        {s.logo && <img src={s.logo} alt={`${s.name} logo`} width={96} height={48} loading="lazy" decoding="async" className={img ? "sw-logo" : "sw-logo-only"} />}
      </span>
      <span className="sw-name">{s.name}</span>
      <span className="sw-date">
        <time dateTime={s.releaseDate}>{pre ? `Out ${shortDate(s.releaseDate)}` : `Released ${shortDate(s.releaseDate)}`}</time>
        {pre && <span className="tag">Pre-order</span>}
      </span>
      <span className="sw-stock">
        {c ? (
          <>
            <b>
              {c.inStock} {pre ? "on pre-order" : "in stock"}
            </b>{" "}
            of {plural(c.products, "product")}
          </>
        ) : (
          "Not listed here"
        )}
      </span>
    </>
  );
  return (
    <li data-filter={`${s.name} ${series} ${s.code} ${s.releaseDate.slice(0, 4)}`}>
      {c ? (
        <Link href={`/${r.region}/sets/${s.slug}`} prefetch={false} className="sw-tile group">
          {body}
        </Link>
      ) : (
        <div className="sw-tile sw-off">{body}</div>
      )}
    </li>
  );
}

/** "Delta Reign" → "DR", "30th Celebration" → "30C": a stand-in for a set sets.ts has no logo for yet. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => (/^\d/.test(w) ? w.replace(/\D.*$/, "") : w[0]))
    .join("")
    .toUpperCase()
    .slice(0, 3);
}
