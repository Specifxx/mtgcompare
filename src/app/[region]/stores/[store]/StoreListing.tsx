import { TitleAds } from "@/components/TitleAds";
import Link from "@/components/Link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { Ago } from "@/components/Ago";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NoPreFooter } from "@/components/Ebay";
import { EbayStrip } from "@/components/EbayStrip";
import { OutboundLink } from "@/components/OutboundLink";
import { pageHref, Pagination } from "@/components/Pagination";
import { StockPill } from "@/components/StockPill";
import { storeProduct } from "@/lib/store-product";
import { offerLink, REL_STORE, storeRetailer } from "@/lib/affiliate";
import { PAGE_SIZE, storeOffers, storeStat, storeTypeRows } from "@/lib/data";
import { listHasRoomForFooter } from "@/lib/ebay-ads";
import { money, timeAgo } from "@/lib/format";
import { storeIndexable, storeIntro, titleText } from "@/lib/hub-copy";
import { thumb } from "@/lib/images";
import { regionOfMarket, type RegionInfo } from "@/lib/regions";
import { offerStock, offerStockLabel } from "@/lib/sealed-offers";
import { isPreorderSet } from "@/lib/release";
import { pageMeta } from "@/lib/seo";
import { seoCopy } from "@/lib/seo-titles";
import { retiredStoreMarket } from "@/lib/retired-stores";
import { isMarketplace, STORE_BY_KEY, storeHost, storesInMarket, type StoreConfig } from "@/lib/stores";
import { Flag } from "@/components/Flag";
import { StoreOfferBanner } from "@/components/StoreOfferBanner";
import { StoreBadgeBox } from "@/components/StoreBadgeBox";
import { storeBadge } from "@/lib/embed";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { RegionLine } from "@/components/RegionLine";

// Shared by /[region]/stores/[store] (page 1) and …/page/[n]: a big store has
// 1,400 listings, so each page of 48 is its own cached render reading only its
// own rows (storeOffers pages in SQL). Same shape as the browse page.

// Independent stores only. TCGplayer is in STORE_BY_KEY (the importer reads it)
// but is a marketplace, not a store: it has no store page.
export function storeFor(key: string): StoreConfig | null {
  const s = STORE_BY_KEY.get(key);
  return s && !isMarketplace(s) ? s : null;
}

/** Page N from its URL segment, or a 404 for "0", "abc" or "1" (page 1 is the bare URL). */
export function pageNumber(n: string): number {
  if (!/^[1-9]\d{0,3}$/.test(n) || n === "1") notFound();
  return Number(n);
}

/** The store, if this region's. A store belongs to one region: its URL under any other goes to its own page (2026-12-22, was a 404). */
export function storeInRegion(key: string, r: RegionInfo): StoreConfig {
  const s = storeFor(key);
  // A store we removed: its page moves to this region's store list for good, never a 404 (lib/retired-stores.ts).
  if (!s && retiredStoreMarket(key)) permanentRedirect(`/${r.region}/stores`);
  const own = s ? regionOfMarket(s.market) : null;
  if (!s || !own) notFound();
  if (own.region !== r.region) permanentRedirect(`/${own.region}/stores/${s.key}`);
  return s;
}

// One read of the store's StoreStat row per render, shared by generateMetadata (the noindex rule) and the page.
const getOffers = cache((key: string, page: number) => storeOffers(key, page));
const getStoreStat = cache((key: string) => storeStat(key));

/**
 * A store that lists nothing, or is dormant, is a thin page: noindex (and hub-data.ts activeStoreKeys leaves it out of the
 * sitemap). The page itself still renders, for the links product pages make to it.
 */
export async function storeMeta(r: RegionInfo, s: StoreConfig, page: number): Promise<Metadata> {
  const [st, rows] = await Promise.all([getStoreStat(s.key), getOffers(s.key, page)]);
  const now = Date.now();
  const sample = rows.find(o => offerStock(o, now) === "open" && o.priceCents > 0 && !isPreorderSet(o.product.setCode));
  const intro = `Compare MTG prices at ${s.name} in ${r.inName}.${page > 1 ? ` Page ${page}.` : ""}`;
  const example = sample ? `${intro} ${sample.product.name} is listed at ${money(sample.priceCents, s.market)} before shipping.` : "";

  // At most 60 characters shown (lib/seo-titles.ts): a long store name drops the extras, then the suffix.
  const title = seoCopy.storeTitle(s.name, page);
  return {
    ...pageMeta({
      title: titleText(title),
      description: example && example.length <= 160 ? example : `${intro} Check stock and compare sealed products across ${r.adjective} stores.`,
      path: pageHref(`/${r.region}/stores/${s.key}`, page),
      noindex: !storeIndexable(st),
    }),
    title,
  };
}

export async function StorePage({ r, s, page }: { r: RegionInfo; s: StoreConfig; page: number }) {
  // The intro (page 1 only: later pages are the same store's list, and say so) reads the store's listings by type: one store's rows.
  const [offers, st, typeRows] = await Promise.all([getOffers(s.key, page), getStoreStat(s.key), page === 1 ? storeTypeRows(s.key) : Promise.resolve([])]);
  const listed = Math.max(st?.listed ?? 0, offers.length);
  const pages = Math.max(1, Math.ceil(listed / PAGE_SIZE));
  const base = `/${r.region}/stores/${s.key}`;
  // Past the last page (the store lists fewer products than when this URL was found): its first page, a 307 because the list grows back.
  if (page > 1 && !offers.length) redirect(base);
  const now = Date.now();
  return (
    <div className="page py-8">
      <Breadcrumbs
        items={[
          { href: `/${r.region}`, label: r.name },
          { href: `/${r.region}/stores`, label: "Stores" },
          page > 1 ? { href: base, label: s.name } : { label: s.name },
          ...(page > 1 ? [{ label: `Page ${page}` }] : []),
        ]}
      />
      <div className="card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="eyebrow">
            <Flag code={r.short} /> {r.name} · prices in {r.currency}
          </div>
          <h1 className="page-title mt-1">{s.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {st?.inStock ?? 0} Magic sealed products in stock · {listed} listed · last read{" "}
            {st?.lastOkAt ? <Ago iso={st.lastOkAt.toISOString()} initial={timeAgo(st.lastOkAt)} /> : "not yet"}
            {pages > 1 && ` · page ${page} of ${pages}`}
          </p>
          <RegionLine />
          <TitleAds />
          {st?.dormant && (
            <p className="mt-2 max-w-xl text-sm text-muted">
              None of these listings is shown as in stock: the store had none in stock when we last read it, or its &ldquo;in stock&rdquo;
              prices sat far below every other store&rsquo;s and were not trusted. It is treated as dormant: its listings stay on product
              pages, marked sold out, but it no longer counts towards how many stores list a product.
            </p>
          )}
        </div>
        <OutboundLink href={s.base} rel={REL_STORE} retailer={storeRetailer(s.name, s.market)} placement="store-page" className="btn-ghost shrink-0">
          Visit {storeHost(s)} <span aria-hidden="true">↗</span>
        </OutboundLink>
      </div>
      {page === 1 && <StoreOfferBanner market={s.market} base={s.base} now={now} />}
      {page === 1 && (
        <div className="mt-6 max-w-3xl space-y-3 leading-7 text-muted">
          {storeIntro({ name: s.name, host: storeHost(s), platform: s.platform, r, rows: typeRows, storesInRegion: storesInMarket(s.market).length, dormant: !!st?.dormant }).map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      )}
      {offers.length ? (
        <div className="card mt-6 overflow-hidden">
          <ul className="divide-y divide-line">
            {offers.map((o) => {
              const state = offerStock(o, now);
              const shop = state === "open" && storeProduct(o.url, s.base, o.priceCents)
                ? offerLink(s.key, o.url, r.region, "store-product") : null;
              const pre = isPreorderSet(o.product.setCode);
              return (
                <li key={o.product.slug} className="relative flex items-center gap-2 px-3 py-3 sm:gap-4 hover:bg-raised sm:px-5">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-raised">
                    {o.product.imageUrl && (
                      <img src={thumb(o.product.imageUrl, 120)!} alt={o.product.name} width={56} height={56} loading="lazy" decoding="async" className="h-full w-full object-contain p-1" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/${r.region}/p/${o.product.slug}`} prefetch={false} className="line-clamp-2 font-semibold after:absolute after:inset-0 after:content-[''] hover:text-brand sm:line-clamp-1">
                      {o.product.name}
                    </Link>
                    <div className="text-xs text-muted">{o.product.productType}</div>
                  </div>
                  {/* Stacked on phones, so the name keeps the row's width. */}
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                    <StockPill state={state} preorder={pre}>
                      {offerStockLabel(state, pre)}
                    </StockPill>
                    {shop ? (
                      <OutboundLink href={shop.href} rel={shop.rel} retailer={storeRetailer(s.name, s.market)} placement="store-product"
                        aria-label={`${pre ? "Pre-order" : "Shop"} ${o.product.name} at ${s.name} for ${money(o.priceCents, s.market)}${shop.sponsored ? ", affiliate link" : ""}`}
                        className="relative z-10 inline-flex min-h-11 flex-col items-end justify-center rounded-lg bg-raised px-2 text-right font-semibold text-brand hover:underline focus-visible:ring-2">
                        <span className="tabular">{money(o.priceCents, s.market)}</span>
                        <span className="text-xs">{pre ? "Pre-order" : "Shop"} ↗</span>
                        {shop.sponsored && <span className="text-[10px] text-muted">Affiliate link</span>}
                      </OutboundLink>
                    ) : (
                      <div className={`tabular text-right font-display font-bold sm:w-24 ${state === "open" ? "" : "text-faint"}`}>{money(o.priceCents, s.market)}</div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="card mt-6 px-6 py-10 text-center text-muted">
          {st?.lastError ? "We couldn't read this store's listings on the last check." : "No Magic sealed listings found at this store yet."}
        </div>
      )}
      <Pagination base={base} page={page} pages={pages} />
      <p className="mt-4 text-xs text-muted">In stock first, then cheapest first. Prices are the store&rsquo;s own, in {r.currency}, and exclude shipping.</p>
      {page === 1 && <StoreBadgeBox html={storeBadge(SITE_URL, SITE_NAME, "Magic sealed", base)} storeName={s.name} />}
      {/* After the store's list, not above it (the list is what the visitor came for). It is the page's one unit, so the strip above the footer is
          dropped. A short list gets no unit at all: a strip under a handful of rows would be over a quarter of the page (the §C4 density ceiling). */}
      <NoPreFooter />
      {listHasRoomForFooter(offers.length) && <EbayStrip region={r.region} context="chase" placement="listings-store" className="mt-8" search={{ kind: "sealed", query: "collector booster box" }} />}
    </div>
  );
}
