"use client";
// The quick view (owner, 2026-10-30: "I really like the kaeyoung quick view pop ups", ported from K Young). A click on any product
// card (a[data-qv]) opens this panel at once with what the card already knows (photo, name, type), then fills in the product page's own
// price rows from /api/quick/<region>/<slug> (CDN-cached for a day), drawn by the table's own OfferRowsWithEbay: eBay first, then
// TCGplayer and Amazon, then the stores, as on the page. The card stays a real link: crawlers, new tabs and modified clicks go to the
// product page, whose server HTML keeps every price.
import type { CaseLineData } from "@/lib/case-line";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import type { PriceFloor } from "@/lib/ebay-offer-row";
import { REGIONS, type Region } from "@/lib/regions";
import { MiniSealedAds, OfferRowsWithEbay, type MiniTcgTile } from "./EbayStrip";
import type { StoreRowData } from "./OfferRows";
import { PriceAlert } from "./premium/PriceAlert";
import { AmazonAccessories } from "./AmazonAccessories";
import { ShareButton } from "./ShareButton";
import { CompareButton } from "./CompareTwo";
import { closeQuickViewUrl, onQuickViewHistory, openQuickViewUrl } from "@/lib/quick-view-url";
import dynamic from "next/dynamic";
import { expandPoints } from "@/lib/price-history-days";
import { AbContext, abSeen, abVisit } from "@/lib/ab-client";
import { ebayRetailer, ebaySearchUrl, REL_SPONSORED } from "@/lib/affiliate";
import { track } from "@/lib/track";
import { xpArm, xpSeen } from "@/lib/xp";
import { OutboundLink } from "./OutboundLink";
import { visitStep } from "@/lib/visit-signals";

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
  /** cm1 (lib/case-line.ts): this box's case at TCGplayer, under the paid rows for the test's "line" arm. */
  caseLine?: CaseLineData | null;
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

  useEffect(() => {
    // Capture phase on the document: runs before Next's Link, which then sees the click already handled and does not navigate.
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = targetOf(e);
      if (!t) return;
      e.preventDefault();
      const h: Head = { api: apiOf(t), href: t.href, region: t.region, name: t.name, sub: t.sub, img: t.img };
      show(h);
      // The product's own link in the address bar while it is open (owner, 2026-11-03), so it can be copied, shared or bookmarked.
      openQuickViewUrl(t.href, h);
      visitStep("qv");
    }
    function show(h: Head | null) {
      setHead(h);
      if (!h) return;
      setData("loading");
      load(h.api).then((d) => setData((cur) => (cur === "loading" ? d : cur)));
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
  }, []);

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
  // The cheapest open row (stores and TCGplayer, the rows the table crowns from); none on a pre-order, where the table crowns no best price.
  const cheapest = got && !got.preorder ? [...got.rows, got.tcg].filter((r): r is StoreRowData => !!r && r.open).sort((x, y) => x.cents - y.cents)[0] ?? null : null;
  return (
    <AbContext.Provider value={ab}>
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={name}>
      <button type="button" aria-label="Close" tabIndex={-1} className="qv-backdrop absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={close} />
      <div className="qv-panel relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl">
        {/* Rift Compare's quick view layout (owner, 2026-12-06: "copy RiftCompare's entire quick view open"): the image is the big
            left column; the name, stores and share sit under it; the prices are the right column. Close is top-right on the panel. */}
        <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-20 grid h-11 w-11 place-items-center rounded-full bg-surface/90 text-muted shadow-card hover:bg-raised hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="grid min-h-0 flex-1 overflow-y-auto sm:grid-cols-[300px_1fr]">
          <div className="qv-head border-b border-line bg-raised/40 p-4 sm:border-b-0 sm:border-r sm:p-5">
            <div className="plate relative mx-auto aspect-square w-full max-w-[220px] sm:max-w-none">
              {img ? (
                <img src={img} alt="" className="absolute inset-0 h-full w-full object-contain p-3 mix-blend-multiply" />
              ) : (
                <div className="flex h-full items-center justify-center p-2 text-center text-[11px] font-semibold text-[#5c606c]">{sub}</div>
              )}
            </div>
            {sub && <p className="mt-3 text-xs font-semibold text-muted">{sub}</p>}
            <h2 className="mt-0.5 font-display text-xl font-bold leading-snug">{name || <span className="qv-shimmer inline-block h-5 w-48 rounded" />}</h2>
            {data && data !== "loading" && data.stores > 0 && (
              <p className="mt-1 text-xs text-faint">
                In stock at {data.inStock} of {data.stores} {data.stores === 1 ? "store" : "stores"}
              </p>
            )}
            {got && <ShareButton title={name} path={head.href} kind="product" text={got.share} className="mt-2" />}
            {got && <CompareButton item={{ api: head.api, href: head.href, region: head.region, name, img }} />}
          </div>
        {/* Prices first on a phone (calm palette, 2026-11-12): the ad pair sat above the rows and pushed every store's price off the
            first screen of the sheet. Below sm it follows the price table; from sm, where the rows are in view either way, it leads. */}
        <div className="flex min-w-0 flex-col p-4 sm:p-5">
          {/* The cheapest-price box leads; the price history now sits below the rows (owner, 2026-11-17). The paid
              pair and the rows are in every arm untouched. */}
          {cheapest && (
            <div className="mb-4 shrink-0 rounded-xl border border-line p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Cheapest price</p>
              <p className="tabular text-3xl font-extrabold">{cheapest.price}</p>
              <p className="truncate text-sm text-muted">{cheapest.name}</p>
              {/* Postage and the total it makes, when the store's checkout was measured (Fiverr review F2, 2026-11-17). */}
              {cheapest.ship && cheapest.ship.max > 0 && (
                <p className="mt-0.5 text-xs text-muted">
                  {cheapest.ship.text}
                  {cheapest.ship.total && <> · <b className="font-semibold text-ink">{cheapest.ship.total}</b></>}
                </p>
              )}
              <QvHero key={got!.ebay.slug} cheapest={cheapest} tcg={got!.tcg} query={got!.ebay.query} region={head.region} />
            </div>
          )}
          {data && data !== "loading" && (
            <div className="mb-4 shrink-0">
              <MiniSealedAds
                region={head.region}
                context={data.ebay.context ?? `item:${data.ebay.slug}`}
                tcg={[]}
                ebayPlacement="listings-quickview-mini"
                tcgPlacement="tcgplayer-strip-quickview"
                ebayQuery={data.ebay.query}
                tcgSearchHref={data.ads?.tcgSearch ?? ""}
                floor={data.ebay.floor}
              />
            </div>
          )}
          <h3 className="mb-3 text-base font-semibold">Every store&rsquo;s price</h3>
          {data === "loading" ? (
            <Skeleton />
          ) : data ? (
            <div className="card shrink-0 overflow-hidden">
              <OfferRowsWithEbay rows={data.rows} tcg={data.tcg} amazon={data.amazon} region={head.region} slug={data.ebay.slug} query={data.ebay.query} floor={data.ebay.floor} packs={data.ebay.packs} allowBest={!data.preorder} preorder={data.preorder} maxRows={10} caseLine={data.caseLine ?? null} />
            </div>
          ) : (
            <p className="rounded-xl border border-line p-4 text-sm text-muted">Prices did not load. The full page has every store&rsquo;s price.</p>
          )}
          {/* Card-care picks on Amazon under the rows (owner, 2026-12-16: "more amazon links on ... quickviews"), as on the product
              page: never on a pre-order. Placement amazon-accessory-quickview. */}
          {got && !got.preorder && <AmazonAccessories region={head.region} page={head.href} variant="quickview" className="mt-4 shrink-0" />}
          {/* The price history sits below the rows (owner, 2026-11-17: moved from the top). */}
          {(got?.history || got?.tcgHistory) && (
            <div className="mt-4 shrink-0 [min-height:13.5rem]">
              <PriceHistoryTwoLine
                values={got.history ? expandPoints(got.history.pts, got.history.through, 400) : []}
                tcg={got.tcgHistory ? expandPoints(got.tcgHistory.pts, got.tcgHistory.through, 400) : []}
                market={REGIONS[head.region].market}
                compact
              />
            </div>
          )}
        </div>
        </div>
        <div className="border-t border-line p-4 sm:px-5">
          {/* The product page's price alert (2026-11-13): most buy clicks start in this panel and most visitors never open the product
              page, where the only alert button was. A button; the form opens in place on a tap, never by itself. */}
          {got?.alert && (
            <PriceAlert
              key={got.alert.id}
              site={got.alert.site}
              productId={got.alert.id}
              region={got.alert.market}
              priceCents={got.alert.cents}
              className="mb-3"
              buttonClassName="btn-ghost flex w-full items-center justify-center px-5 py-3 text-base"
              prominent
              summary={got.alert.cents == null ? "Email me when a store has it at my price" : "Email me when the price drops"}
            />
          )}
          <Link href={head.href} prefetch={false} onClick={hide} data-see-full-page="" className="btn-ghost flex min-h-12 w-full justify-center border-ink/40 px-5 py-3 text-base font-bold">
            See full page: price history and details <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </div>
    </AbContext.Provider>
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

/**
 * k1 (lib/xp.ts, 18-31 Dec 2026), the A/B/C test of the cheapest-price box: nothing in "off" (the box as it was), in "go" one large
 * button to the cheapest offer, in "duo" that button and the two paid alternatives under it, each marked Ad (TCGplayer with its price
 * or its search, and an eBay search; never called cheaper). The panel exists only in the browser, so the arm is read at render; the
 * exposure is a quick view that drew the box. `qv_hero` counts the box's own clicks.
 */
function QvHero({ cheapest, tcg, query, region }: { cheapest: StoreRowData; tcg: StoreRowData | null; query: string; region: Region }) {
  useEffect(() => xpSeen("k1"), []);
  const arm = xpArm("k1") ?? "off";
  if (arm === "off") return null;
  const hero = (which: "main" | "tcg" | "ebay") => () => track("qv_hero", { k: `${arm}:${which}` });
  const q = query.trim();
  const alt = tcg && tcg !== cheapest && (tcg.open || tcg.search) ? tcg : null;
  return (
    <>
      <span className="mt-3 block" onClickCapture={hero("main")} onAuxClickCapture={hero("main")}>
        <OutboundLink href={cheapest.href} rel={cheapest.rel} retailer={cheapest.retailer} placement="quickview-table" className="btn-primary flex min-h-12 w-full justify-center px-5 py-3 text-base">
          <span className="truncate">View deal at {cheapest.name}</span> <span aria-hidden="true">↗</span>
          {cheapest.kind === "tcgplayer" && <span className="sr-only"> (ad)</span>}
        </OutboundLink>
      </span>
      {arm === "duo" && (alt || q) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm" data-ad="quickview-hero">
          <span className="text-xs text-muted">Also on</span>
          <span className="ad-pill">Ad</span>
          {alt && (
            <span onClickCapture={hero("tcg")} onAuxClickCapture={hero("tcg")}>
              <OutboundLink href={alt.href} rel={alt.rel} retailer={alt.retailer} placement="quickview-table" className="btn-soft min-h-10 px-3 py-1.5">
                TCGplayer{alt.search ? "" : <b className="tabular ml-1 font-bold">{alt.price}</b>} <span aria-hidden="true">↗</span>
                <span className="sr-only"> (ad)</span>
              </OutboundLink>
            </span>
          )}
          {q && (
            <span onClickCapture={hero("ebay")} onAuxClickCapture={hero("ebay")}>
              <OutboundLink href={ebaySearchUrl(q, region, "listings-best-price")} rel={REL_SPONSORED} retailer={ebayRetailer(region)} placement="listings-best-price" className="btn-soft min-h-10 px-3 py-1.5">
                eBay <span aria-hidden="true">↗</span>
                <span className="sr-only"> (ad)</span>
              </OutboundLink>
            </span>
          )}
        </div>
      )}
    </>
  );
}
