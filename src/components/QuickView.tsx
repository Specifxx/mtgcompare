"use client";
// The quick view (owner, 2026-10-30: "I really like the kaeyoung quick view pop ups", ported from K Young). A click on any product
// card (a[data-qv]) opens this panel at once with what the card already knows (photo, name, type), then fills in the product page's own
// price rows from /api/quick/<region>/<slug> (CDN-cached for a day), drawn by the table's own OfferRowsWithEbay: TCGplayer first, then eBay, then
// TCGplayer and Amazon, then the stores, as on the page. The card stays a real link: crawlers, new tabs and modified clicks go to the
// product page, whose server HTML keeps every price.
import { lookAt } from "./LastLookedBar";
import type { CaseBuyData } from "@/lib/case-buy";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import { EBAY_CAN_BE_BEST, deliveredTotalCents, type PriceFloor } from "@/lib/ebay-offer-row";
import { money } from "@/lib/format";
import { REGIONS, type Region } from "@/lib/regions";
import { SITE_NAME } from "@/lib/site";
import { CaseBuy } from "./CaseBuy";
import { MiniSealedAds, OfferRowsWithEbay, QuickTcgListings, useEbayPick, type MiniTcgTile } from "./EbayStrip";
import { useRankedRows, type StoreRowData } from "./OfferRows";
import { PriceAlert } from "./premium/PriceAlert";
import { AmazonAccessories } from "./AmazonAccessories";
import { ShareButton } from "./ShareButton";
import { CompareButton } from "./CompareTwo";
import { closeQuickViewUrl, onQuickViewHistory, openQuickViewUrl } from "@/lib/quick-view-url";
import dynamic from "next/dynamic";
import { FREE_WINDOW } from "@/lib/history-access";
import { expandPoints } from "@/lib/price-history-days";
import { AbContext, abSeen, abVisit } from "@/lib/ab-client";
import { visitStep } from "@/lib/visit-signals";
import { RegionSelect } from "./RegionLine";

interface Head {
  api: string;
  href: string;
  region: Region;
  name: string;
  sub: string;
  img: string | null;
}
interface Data {
  stores: number;
  /** The same set's sealed case, above the price rows (lib/case-buy.ts); null = none. */
  kase?: CaseBuyData | null;
  /** the share message (lib/share-link.ts) */
  share?: string;
  inStock: number;
  rows: StoreRowData[];
  tcg: StoreRowData | null;
  amazon: StoreRowData | null;
  ebay: { slug: string; query: string; floor: PriceFloor | null; packs: number | null; context?: string };
  /** The pair above the rows (Rift Compare's listing ads, owner 2026-12-06): TCGplayer tiles from the route. */
  ads?: { tcg: MiniTcgTile[]; tcgSearch: string };
  preorder: boolean;
  /** The price history (change-points) when the product has MIN_DAYS of it here; absent in a response the CDN kept from before. */
  history?: { through: number; pts: [number, number | null, number][] } | null;
  /** Days of the shops\' own prices we hold: which Premium ranges exist (lib/history-access.ts). */
  recorded?: number;
  /** TCGplayer's market price as change-points, converted to the region's currency (the chart's dashed line); absent in an older response. */
  tcgHistory?: { through: number; pts: [number, number | null, number][] } | null;
  /** The product page's price alert (2026-11-13); absent in a response the CDN kept from before. */
  alert?: { site: string; id: string; cents: number | null; market: string };
  name: string;
  sub: string;
  img: string | null;
}

// Loaded only when a panel has a series to draw: the chart's code is not in the page's first load.
// OP Compare's two-line chart (owner, 2026-11-19), here since the quick-view A/B test ended on 2026-12-04.
const PriceHistoryTwoLine = dynamic(() => import("./PriceHistoryTwoLine").then((m) => m.PriceHistoryTwoLine), { ssr: false });

const cache = new Map<string, Promise<Data | null>>();
function load(api: string): Promise<Data | null> {
  let p = cache.get(api);
  if (!p) {
    p = fetch(api)
      .then((r) => (r.ok ? (r.json() as Promise<Data>) : null))
      .catch(() => null);
    p.then((d) => d || cache.delete(api));
    cache.set(api, p);
  }
  return p;
}
// Every link to a product page opens it (owner, 2026-10-31: "whenever I click on any item … a quick view open like K Young"): a
// card's data-qv attributes when it has them, else the region and slug read from the href (/<region>/p/<slug>), with the name and
// photo the link itself shows until the response brings the product's own. Links inside the quick view, and on the product's own
// page, navigate as usual.
const PRODUCT_PATH = /^\/(au|nz|us|uk|ca|eu|sg)\/p\/([^/?#]+)\/?$/;
interface Target {
  region: Region;
  slug: string;
  href: string;
  name: string;
  sub: string;
  img: string | null;
}
function targetOf(e: Event): Target | null {
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.closest("[role=dialog]")) return null;
  const href = a.getAttribute("href")!;
  if (a.dataset.qv && a.dataset.qvRegion) {
    return { region: a.dataset.qvRegion as Region, slug: a.dataset.qv, href, name: a.dataset.qvName || "", sub: a.dataset.qvSub || "", img: a.dataset.qvImg || null };
  }
  const m = PRODUCT_PATH.exec(href);
  if (!m || window.location.pathname.replace(/\/$/, "") === href.replace(/\/$/, "")) return null;
  const img = a.querySelector("img");
  const text = (a.textContent || "").replace(/\s+/g, " ").trim();
  return { region: m[1] as Region, slug: decodeURIComponent(m[2]), href, name: img?.alt || (text.length <= 140 ? text : ""), sub: "", img: img?.currentSrc || img?.src || null };
}
const apiOf = (t: Target) => `/api/quick/${t.region}/${encodeURIComponent(t.slug)}`;

export function QuickView() {
  const [head, setHead] = useState<Head | null>(null);
  const [data, setData] = useState<Data | null | "loading">(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Closing steps back to the list's own URL (lib/quick-view-url.ts); the details link only hides it, and lands on the URL already shown.
  const close = useCallback(() => {
    setHead(null);
    closeQuickViewUrl();
  }, []);
  const hide = useCallback(() => setHead(null), []);

  /** The API address the panel waits for: a slow answer for a region since left is dropped. */
  const wanted = useRef("");
  /** The region picked inside the panel, where the product may have no prices. */
  const [moved, setMoved] = useState<Region | null>(null);
  const show = useCallback((h: Head | null) => {
    wanted.current = h?.api ?? "";
    setHead(h);
    if (!h) return;
    setData("loading");
    void lookAt(h.region, decodeURIComponent(h.api.split("/").pop()!), load(h.api));
    load(h.api).then((d) => wanted.current === h.api && setData(d));
  }, []);
  // Another region's prices for the same product, in place: the list behind it stays as it is.
  const move = (to: Region) => {
    if (!head) return;
    const slug = head.api.split("/").pop()!;
    const h: Head = { ...head, api: `/api/quick/${to}/${slug}`, href: `/${to}/p/${slug}`, region: to };
    show(h);
    openQuickViewUrl(h.href, h);
    setMoved(to);
  };

  useEffect(() => {
    // Capture phase on the document: runs before Next's Link, which then sees the click already handled and does not navigate.
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = targetOf(e);
      if (!t) return;
      e.preventDefault();
      const h: Head = { api: apiOf(t), href: t.href, region: t.region, name: t.name, sub: t.sub, img: t.img };
      setMoved(null);
      show(h);
      // The product's own link in the address bar while it is open (owner, 2026-11-03), so it can be copied, shared or bookmarked.
      openQuickViewUrl(t.href, h);
      visitStep("qv");
    }
    // Back closes the pop-up, Forward reopens it.
    const offHistory = onQuickViewHistory<Head>(show);
    // Warm the response when a mouse rests on a card, so most opens are instant.
    function onOver(e: PointerEvent) {
      const t = e.pointerType === "mouse" ? targetOf(e) : null;
      if (t) load(apiOf(t));
    }
    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerover", onOver, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerover", onOver);
      offHistory();
    };
  }, [show]);

  // The tab's title and description follow the product while its quick view is open (Fiverr review F8, 2026-11-17: the tab still said
  // "All Pokémon sealed products"); both go back on close. Only the browser's document is touched, never the server's HTML.
  const titleName = (data && data !== "loading" ? data.name : "") || head?.name || "";
  useEffect(() => {
    if (!head || !titleName) return;
    const prevTitle = document.title;
    const suffix = prevTitle.includes(" | ") ? prevTitle.slice(prevTitle.lastIndexOf(" | ")) : "";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = meta?.content;
    document.title = `${titleName} prices${suffix}`;
    if (meta) meta.content = `Compare every store's price for ${titleName}, cheapest first.`;
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc != null) meta.content = prevDesc;
    };
  }, [head, titleName]);

  useEffect(() => {
    if (!head) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [head, close]);

  // The A/B tests (lib/ab.ts): this visitor's arms for a quick view in this region, null outside the test's dates. The panel exists
  // only in the browser, after a tap, so the split changes nothing in any page's HTML.
  const region = head?.region;
  const ab = useMemo(() => (region ? abVisit(region) : null), [region]);
  const shown = !!head && !!data && data !== "loading";
  useEffect(() => {
    if (shown) abSeen(ab);
  }, [shown, ab]);

  if (!head) return null;
  const got = data && data !== "loading" ? data : null;
  const name = got?.name || head.name;
  const sub = got?.sub || head.sub;
  const img = head.img || got?.img || null;
  return (
    <AbContext.Provider value={ab}>
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={name}>
      <button type="button" aria-label="Close" tabIndex={-1} className="qv-backdrop absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={close} />
      <div className="qv-panel relative flex max-h-[calc(100%-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
        {/* Rift Compare's quick view layout (owner, 2026-12-06: "copy RiftCompare's entire quick view open"): the image is the big
            left column; the name, stores and share sit under it; the prices are the right column. Close is top-right on the panel. */}
        <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute right-2 top-2 z-20 grid h-11 w-11 place-items-center rounded-full bg-surface/90 text-muted shadow-card hover:bg-raised hover:text-ink lg:right-3 lg:top-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {/* The order is the owner's sketch (2026-12-28): the photo with TCGplayer's listings under it on the left; eBay's live listings,
            the price history, then the price rows on the right. The cheapest price stays beside the name, so nobody has to scroll for it.
            Below lg the two columns are one list (`contents`), in the same order by the `order` classes: photo and cheapest price, eBay,
            TCGplayer, the history, the rows. Beside a 300px photo a tablet's rows were too narrow, their buttons cut off at the edge. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[300px_1fr]">
          <div className="contents lg:block lg:border-r lg:border-line lg:bg-raised/40">
            <div className="qv-head relative shrink-0 border-b border-line bg-raised/40 p-3 lg:border-b-0 lg:bg-transparent lg:p-5 lg:pb-4">
              <div className="plate relative mx-auto aspect-square w-full lg:max-w-[min(100%,27vh)]">
                {img ? (
                  <img src={img} alt="" className="absolute inset-0 h-full w-full object-contain p-3 mix-blend-multiply" />
                ) : (
                  <div className="flex h-full items-center justify-center p-2 text-center text-[11px] font-semibold text-[#5c606c]">{sub}</div>
                )}
              </div>
              {sub && <p className="mt-3 text-xs font-semibold text-muted">{sub}</p>}
              <h2 className="mt-0.5 font-display text-xl font-bold leading-snug">{name || <span className="qv-shimmer inline-block h-5 w-48 rounded" />}</h2>
              {got && !got.preorder && <CheapestLine got={got} region={head.region} />}
              {got && (
                <div className="mt-1 flex items-center gap-2">
                  {got.stores > 0 && (
                    <p className="text-xs text-faint">
                      In stock at {got.inStock} of {got.stores} {got.stores === 1 ? "store" : "stores"}
                    </p>
                  )}
                  {/* Below lg it sits under Close, beside the name. */}
                  <ShareButton title={name} path={head.href} kind="product" text={got.share} className="ml-auto max-lg:!absolute max-lg:right-2 max-lg:top-[3.375rem]" />
                </div>
              )}
            </div>
            {got && <QuickTcgListings region={head.region} tiles={got.ads?.tcg ?? []} searchHref={got.ads?.tcgSearch ?? ""} placement="tcgplayer-strip-quickview" className="order-1 shrink-0 px-4 pb-3 pt-3 lg:px-5 lg:pt-0 lg:pb-4" />}
            {got && (
              <div className="order-5 shrink-0 px-4 pb-4 empty:hidden lg:px-5">
                <CompareButton item={{ api: head.api, href: head.href, region: head.region, name, img }} />
              </div>
            )}
          </div>
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:p-5">
            {/* eBay's live listings first, across the whole column (owner, 2026-12-28): the product's own feed, no Amazon in a pop-up. */}
            {got ? (
              <div className="qv-ebay order-2 min-w-0 shrink-0 px-4 pb-3 pt-3 lg:mb-4 lg:p-0">
                <MiniSealedAds
                  region={head.region}
                  context={got.ebay.context ?? `item:${got.ebay.slug}`}
                  tcg={[]}
                  ebayPlacement="listings-quickview-mini"
                  tcgPlacement="tcgplayer-strip-quickview"
                  ebayQuery={got.ebay.query}
                  searches={[{ name, imageUrl: img ?? null }, ...(got.ads?.tcg ?? [])]}
                  tcgSearchHref=""
                  floor={got.ebay.floor}
                  most={8}
                  note={false}
                />
              </div>
            ) : (
              data === "loading" && <div className="qv-shimmer order-2 mx-4 my-3 h-40 shrink-0 rounded-xl lg:mx-0 lg:mb-4 lg:mt-0" aria-hidden="true" />
            )}
            {(got?.history || got?.tcgHistory) && (
              <div className="order-3 shrink-0 max-lg:mx-4 max-lg:mb-3 lg:mb-4">
                <PriceHistoryTwoLine
                  values={got.history ? expandPoints(got.history.pts, got.history.through, FREE_WINDOW) : []}
                  tcg={got.tcgHistory ? expandPoints(got.tcgHistory.pts, got.tcgHistory.through, FREE_WINDOW) : []}
                  market={REGIONS[head.region].market}
                  compact
                  recorded={got.recorded}
                  slug={got.ebay.slug}
                />
              </div>
            )}
            <div className="order-4 flex shrink-0 flex-col px-4 pb-4 pt-1 lg:p-0">
              {got?.kase && <CaseBuy data={got.kase} region={head.region} page="quickview" className="mb-3" />}
              <div className="mb-1.5 lg:mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold max-sm:sr-only lg:text-base">Every store&rsquo;s price</h3>
                <RegionSelect region={head.region} place="quickview" onPick={move} />
              </div>
              {data === "loading" ? (
                <Skeleton />
              ) : data ? (
                <div className="card shrink-0 overflow-hidden">
                  <OfferRowsWithEbay rows={data.rows} tcg={data.tcg} amazon={data.amazon} region={head.region} slug={data.ebay.slug} query={data.ebay.query} floor={data.ebay.floor} packs={data.ebay.packs} allowBest={!data.preorder} preorder={data.preorder} maxRows={10} />
                </div>
              ) : (
                <p className="rounded-xl border border-line p-4 text-sm text-muted">{moved ? `No prices in ${REGIONS[moved].inName} for this yet. Pick another region.` : <>Prices did not load. The full page has every store&rsquo;s price.</>}</p>
              )}
              {got && <p className="mt-2 text-xs leading-tight text-muted">Affiliate links: as an eBay Partner Network and TCGplayer affiliate, {SITE_NAME} earns from qualifying purchases, at no extra cost to you.</p>}
            </div>
            {/* Card-care picks on Amazon under the rows (owner, 2026-12-16: "more amazon links on ... quickviews"), as on the product
                page: never on a pre-order. Placement amazon-accessory-quickview. */}
            {got && !got.preorder && <AmazonAccessories region={head.region} page={head.href} variant="quickview" className="order-5 shrink-0 max-lg:mx-4 max-lg:mb-4 lg:mt-4" />}
          </div>
        </div>
        {/* The two buttons share a row (stacked they took 116px of a phone's sheet). An open alert form, and a member's alert with its
            note, take the whole row. */}
        <div className="flex flex-wrap items-start gap-2 border-t border-line px-3 py-2 sm:px-4 lg:gap-3 lg:px-5 lg:py-3 [&>:has(p)]:basis-full [&>[role=status]]:basis-full [&>form]:basis-full">
          {/* The product page's price alert (2026-11-13): most buy clicks start in this panel and most visitors never open the product
              page, where the only alert button was. A button; the form opens in place on a tap, never by itself. */}
          {got?.alert && (
            <PriceAlert
              key={got.alert.id}
              site={got.alert.site}
              productId={got.alert.id}
              region={got.alert.market}
              priceCents={got.alert.cents}
              className="min-w-0 flex-auto"
              buttonClassName="btn-ghost flex min-h-11 w-full items-center justify-center whitespace-nowrap px-2 py-2 text-[13px] sm:text-sm lg:min-h-12 lg:px-5 lg:text-base"
              prominent
              summary={
                <>
                  <span className="lg:hidden">{got.alert.cents == null ? "Email me at my price" : "Email me when it drops"}</span>
                  <span className="max-lg:hidden">{got.alert.cents == null ? "Email me when a store has it at my price" : "Email me when the price drops"}</span>
                </>
              }
            />
          )}
          <Link href={head.href} prefetch={false} onClick={hide} data-see-full-page="" className="btn-ghost flex min-h-11 flex-auto items-center justify-center whitespace-nowrap border-ink/40 px-2 py-2 text-[13px] font-bold sm:text-sm lg:min-h-12 lg:px-5 lg:text-base">
            <span className="lg:hidden">See full page</span>
            <span className="max-lg:hidden">See full page: price history and details</span> <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </div>
    </AbContext.Provider>
  );
}

/**
 * "From $X" beside the product's name, no store named (owner, 2026-12-30: no best-price spotlight): the price of the same winner the table below crowns (OfferRowsWithEbay's own rule), so the line and
 * the badge never disagree. TCGplayer's US$ price is never compared with another currency (`comparable`): an Australian visitor was told
 * "US$100, TCGplayer" over a table whose Best price was eBay's A$165.
 */
function CheapestLine({ got, region }: { got: Data; region: Region }) {
  const { mode, rows } = useRankedRows(got.rows);
  const { ref, cents, deliveredCents, bestable } = useEbayPick({ region, slug: got.ebay.slug, floor: got.ebay.floor, packs: got.ebay.packs, placement: "listings-best-price" });
  const store = rows.find((r) => r.open) ?? null;
  const tcg = got.tcg && got.tcg.open && !got.tcg.search && got.tcg.comparable !== false ? got.tcg : null;
  let low = store ? deliveredTotalCents(store.cents, store.ship?.min, mode) : Infinity;
  let top: { price: string; ship?: string | null } | null = store ? { price: store.price, ship: store.ship && store.ship.max > 0 ? store.ship.text : null } : null;
  if (tcg && deliveredTotalCents(tcg.cents, null, mode) < low) {
    low = deliveredTotalCents(tcg.cents, null, mode);
    top = { price: tcg.price, ship: "Shipping at checkout" };
  }
  if (EBAY_CAN_BE_BEST && bestable && cents != null && deliveredCents != null && deliveredCents < low) top = { price: money(cents, REGIONS[region].market) };
  if (!top) return null;
  return (
    <div ref={ref} className="mt-1 flex flex-wrap items-baseline gap-x-2">
      <span className="text-xs text-muted">From</span>
      <span className="tabular text-xl font-extrabold leading-7">{top.price}</span>
      {top.ship && <span className="text-xs text-muted">{top.ship}</span>}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line" aria-label="Loading prices" aria-busy="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-4">
          <div className="flex-1 space-y-1.5">
            <div className="qv-shimmer h-3.5 w-1/3 rounded" />
            <div className="qv-shimmer h-2.5 w-1/2 rounded" />
          </div>
          <div className="qv-shimmer h-11 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}
