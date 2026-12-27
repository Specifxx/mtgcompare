import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Ago } from "@/components/Ago";
import { AnswerParts } from "@/components/AnswerLine";
import { BrowseGrid } from "@/components/BrowseGrid";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageFan } from "@/components/home/PageFan";
import { EbayStrip } from "@/components/EbayStrip";
import { InlineAds } from "@/components/InlineAds";
import { pageHref } from "@/components/Pagination";
import { marketPage } from "@/lib/browse-data";
import { compactCard } from "@/lib/compact";
import { lastCheckedAt, marketProductCount, PAGE_SIZE } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { homeLine } from "@/lib/home-line";
import type { RegionInfo } from "@/lib/regions";
import { pageMeta, regionAlternates } from "@/lib/seo";
import { storesInMarket } from "@/lib/stores";
import { ReturnCard } from "@/components/ReturnCard";

// Shared by /[region]/sealed (page 1) and /[region]/sealed/page/[n]. Both are CDN-cached renders of the same list: a page segment, not
// ?page=, because reading searchParams would make the route dynamic and re-query the database on every request (src/lib/db.ts,
// rule 4).
//
// A render reads ONE page of 48 rows, in SQL, in the browse order (lib/browse-data.ts marketPage), plus one COUNT for the page
// count. The whole list is no longer in the HTML: filters, sorts and ?q= work over the region's CDN-cached index
// (/api/browse/<region>), which BrowseGrid loads only once one of them is used.

/** Page N from its URL segment, or a 404 for "0", "abc" or "1" (page 1 is the bare URL). */
export function pageNumber(n: string): number {
  if (!/^[1-9]\d{0,3}$/.test(n) || n === "1") notFound();
  return Number(n);
}

const SUFFIX = " | MTG Compare"; // the root layout's title template

export function browseTitle(r: RegionInfo, page: number): string {
  const suffix = page > 1 ? ` — page ${page}` : "";
  const long = `All Magic sealed products in ${r.inName}${suffix}`;
  return `${long}${SUFFIX}`.length <= 60 ? long : `Magic sealed products in ${r.inName}${suffix}`;
}

export function browseMeta(r: RegionInfo, page: number): Metadata {
  const base = `/${r.region}/sealed`;
  return pageMeta({
    title: browseTitle(r, page),
    description: `Every Magic sealed product ${r.adjective} stores${r.market === "US" ? " and TCGplayer" : ""} list: booster boxes, bundles, Commander decks and packs, with today’s stock and lowest price in ${r.currency}.${page > 1 ? ` Page ${page}.` : ""}`,
    path: pageHref(base, page),
    // Page 1 is the canonical browse page in every region (with hreflang); a
    // later page is canonical to itself (pageMeta's default) and has no alternates.
    alternates: page > 1 ? undefined : regionAlternates(r.region, "/sealed"),
  });
}

export async function BrowsePage({ r, page }: { r: RegionInfo; page: number }) {
  // Past page 1, the COUNT comes first: /us/sealed/page/9999 costs a count, not a page read. It goes to page 1 (a 307: the list was
  // that long when the URL was found, and may be again; 2026-12-22, was a 404).
  const counting = marketProductCount(r.market);
  const base = `/${r.region}/sealed`;
  if (page > 1 && page > Math.ceil((await counting) / PAGE_SIZE)) redirect(base);
  const [total, cards, checked, line] = await Promise.all([counting, marketPage(r.market, page), lastCheckedAt(r.market), page === 1 ? homeLine(r).catch(() => []) : []]);
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, page > 1 ? { href: base, label: "All sealed" } : { label: "All sealed" }, ...(page > 1 ? [{ label: `Page ${page}` }] : [])]} />
      <div className={page === 1 ? "page-fan-host list-head" : undefined}>
        {page === 1 && <PageFan srcs={cards.map((c) => c.imageUrl)} />}
      <h1 className="page-title browse-h1">All Magic sealed in {r.inName}</h1>
      {/* Page 1 opens with today's price of the box most shoppers here want (lib/home-line.ts, 2026-12-22). */}
      <p className="page-lead browse-intro mt-2" data-answer={line.length > 0 ? "" : undefined}>
        {line.length > 0 && (
          <>
            <AnswerParts parts={line} />{" "}
          </>
        )}
        {total.toLocaleString("en")} products across {storesInMarket(r.market).length} {r.adjective} stores
        {r.market === "US" && " and TCGplayer"}, in {r.currency} before shipping.
      </p>
      {/* A line of its own that never wraps: <Ago> corrects the cached "3 hours ago" in the browser, and a longer or shorter phrase
          inside the paragraph above could change its line count and move the whole page. */}
      {checked && (
        <p className="browse-intro mt-1.5 flex items-center gap-2 whitespace-nowrap text-sm text-muted">
          <span className="h-2 w-2 shrink-0 rounded-full bg-open" aria-hidden="true" />
          <span>
            Prices checked <Ago iso={checked.toISOString()} initial={timeAgo(checked)} />
          </span>
        </p>
      )}
      </div>
      <h2 className="sr-only">Products</h2>
      <div className="mt-6">
        <ReturnCard />
        {/* Page 1 only: the sealed Pokémon strip (image tiles of real listings; the compact CTA row when there are none), on a row of its
            own after the first products of the unfiltered list (BrowseGrid places it). */}
        <BrowseGrid
          rows={cards.map(compactCard)}
          total={total}
          region={r.region}
          base={base}
          page={page}
          strip={page === 1 ? <EbayStrip region={r.region} context="sealed" placement="listings-browse" search={{ kind: "sealed", query: "" }} /> : undefined}
        />
      </div>
      {/* One TCGplayer block under the list, never above the results (owner, 2026-12-27); this list had none at any width. */}
      <InlineAds region={r.region} tiles={[]} className="mt-10" />
    </div>
  );
}
