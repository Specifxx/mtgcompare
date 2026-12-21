"use client";
// The eBay takeover test (owner, 2026-12-11; every rule and the off switches are in lib/ebay-takeover.ts, the why in DECISIONS.md).
// A full-screen pop-up of live eBay Magic listings picked for this visitor. Version 2 (owner, 11 Dec 08:00 UTC, "more intrusive and
// more frequently"): every 2nd page and again after a minute on the same page, 8-second lock (lib/ebay-takeover.ts nextOpenIn). Same code for every visitor and every crawler (no user-agent check: no cloaking). Never while typing.
//
// VERSION 4 (owner, 2026-12-15): TCGplayer sealed tiles instead of eBay listings (TAKEOVER_NETWORK); every event then carries v=4 and
// net=tcg, tile clicks a buy_click {retailer: TCGplayer, placement: "tcgplayer-takeover"}.
//
// Events (one Vercel event, `takeover`, never sampled; read in Vercel Web Analytics → Events → takeover, grouped by k):
//   every event carries v=2 from version 2 (none = version 1, 11 Dec 05:25-08:15 UTC)
//   k=shown   {n, mine, page, first, nth}  it opened: tiles, personal tiles, page kind, 1 on the visit's first page, show number
//   k=empty   {page}                   due but fewer than MIN_TILES listings: not shown
//   k=close   {t, via, nth}            closed: seconds-open bucket (5 | 6-10 | 11-30 | 31+; v2 cannot close before 8 s, v1 and v3 before 5 s), via x | esc | outside | keep
//   k=click   {pos, src, cents, cur}   a tile: its place in the grid, where it came from (page | viewed | hot), its eBay price
//   k=next    {}                       a visitor who saw it went on to another page in the same visit (the harm read)
// and for every tile click a buy_click {retailer, placement: "ebay-takeover"}, so Empire HQ's placement reads count it.
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ebayRetailer, ebayRetailerForHref, ebaySearchUrl, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, tcgplayerSearchUrl, tilePlacement } from "@/lib/affiliate";
import { isSingle, remix } from "@/lib/ad-singles";
import { tcgAdPrice } from "@/lib/ad-price";
import { acceptResponse, formatAge, formatPrice, listingsUrl, parseRegion, shipLabel } from "@/lib/ebay-context";
import {
  CLOSE_LOCK_MS,
  MIN_TILES,
  NEXT_KEY,
  PAGES_KEY,
  SHOWN_KEY,
  STATE_KEY,
  TAKEOVER_NETWORK,
  TAKEOVER_VERSION,
  getTcgPool,
  orderTcgTiles,
  closeBucket,
  mergeTiles,
  nextOpenIn,
  pageKind,
  parseState,
  takeoverContexts,
  takeoverOn,
  takeoverHeldOut,
  takeoverPathAllowed,
  takeoverRegion,
  type TakeoverContext,
  type TakeoverTile,
  type TcgPoolTile,
} from "@/lib/ebay-takeover";
import { track } from "@/lib/track";
import { visitorBusy, watchTyping } from "@/lib/visitor-busy";
import { readRecent } from "@/components/Recent";
import type { Region } from "@/lib/regions";
import { NoPopupsForPremium } from "@/components/premium/NoPopupsForPremium";
import { POPUP_UPSELL_TEXT, notePopupUpsellClick } from "@/lib/popup-upsell";
import { trackPremium } from "@/lib/premium-member";
import { DealsBubble } from "./DealsBubble";
import { PB1, bubbleDue, bubblePathAllowed, bubbleStore, countBubbleView, db1Id, db1Live, isPhoneWidth, pb1Live, type BubbleStore } from "@/lib/deals-bubble";
import { xpArm, xpSeen } from "@/lib/xp";
import { sealedTier } from "@/lib/sealed-rank";

/** Version 4 (owner, 2026-12-15): TCGplayer fills the pop-up instead of eBay (lib/ebay-takeover.ts TAKEOVER_NETWORK). */
const TCG = TAKEOVER_NETWORK === "tcgplayer";

function send(props: Record<string, string | number>): void {
  try {
    track("takeover", { ...props, v: TAKEOVER_VERSION, net: TCG ? "tcg" : "ebay" });
  } catch {
    /* analytics never gets in the way */
  }
}

function session(key: string, value?: string): string | null {
  try {
    if (value !== undefined) sessionStorage.setItem(key, value);
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

async function loadContext(region: Region, c: TakeoverContext): Promise<TakeoverTile[]> {
  try {
    const r = await fetch(listingsUrl(region, c.context), { headers: { Accept: "application/json" } });
    if (!r.ok) return [];
    const ok = acceptResponse(await r.json(), Date.now(), 1);
    if (!ok) return [];
    return ok.items.map((it) => ({
      id: it.id,
      href: it.href,
      image: it.imageUrl,
      title: it.title,
      price: formatPrice(it.price),
      cents: Math.round(Number(it.price.value) * 100),
      currency: it.price.currency,
      ship: shipLabel(it.ship).text,
      source: c.source,
      fetchedAtMs: ok.fetchedAtMs,
    }));
  } catch {
    return [];
  }
}

/** The TCGplayer arm's tiles: the page's TCGplayer pool (components/TakeoverTcgFeed.tsx), the page's product and viewed ones first. */
function tcgTiles(region: Region, path: string): TakeoverTile[] {
  const now = Date.now();
  return orderTcgTiles(getTcgPool(), path, readRecent(region)).map(({ tile, source }) => ({
    id: tile.slug,
    href: tcgplayerAffiliateUrl(tile.url, region, tilePlacement("tcgplayer-takeover", tile)),
    single: tile.kind === "single",
    image: tile.imageUrl,
    title: tile.name,
    price: tcgAdPrice(tile.priceCents, region, tile.fx),
    cents: tile.priceCents,
    currency: "USD",
    ship: "Sold by TCGplayer sellers",
    source,
    fetchedAtMs: now,
  }));
}

/** The region the visitor picked (RegionSwitcher and RegionSuggest keep it in their own browser), or null. */
function savedRegion(): Region | null {
  try {
    return parseRegion(localStorage.getItem("mtg-region"));
  } catch {
    return null;
  }
}

/** Another dialog the visitor can SEE (the quick view, the phone menu). The cart drawer is always in the page, hidden: it does not count. */
function otherDialogOpen(): boolean {
  for (const el of document.querySelectorAll<HTMLElement>("dialog[open], [role='dialog'][aria-modal='true']")) {
    if (el.closest("[data-ebay-takeover]")) continue;
    const st = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (st.display !== "none" && st.visibility !== "hidden" && Number(st.opacity) > 0 && r.width > 0 && r.height > 0) return true;
  }
  return false;
}

function EbayTakeoverShown() {
  const pathname = usePathname() ?? "/";
  const [tiles, setTiles] = useState<TakeoverTile[]>([]);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(CLOSE_LOCK_MS);
  const openedAt = useRef(0);
  const nthRef = useRef(1);
  const panel = useRef<HTMLDivElement>(null);
  // The page's own region; on a page without one (the blog, guides, card prices) the region the visitor picked, so "near you" is true.
  const pathRegion = parseRegion(pathname.split("/")[1]);
  const regionRef = useRef<Region>(pathRegion ?? "us");

  // Count the visit's pages, and send `next` once when a visitor who saw it opens another page.
  useEffect(() => {
    const n = Number(session(PAGES_KEY) ?? 0) + 1;
    session(PAGES_KEY, String(n));
    const shownOn = session(SHOWN_KEY);
    if (shownOn && shownOn !== "-" && shownOn !== pathname && !session(NEXT_KEY)) {
      session(NEXT_KEY, "1");
      send({ k: "next" });
    }
  }, [pathname]);

  // Bumped on every close, so the next show (same page after a minute, or a later page) is scheduled from the close.
  const [closes, setCloses] = useState(0);
  useEffect(() => {
    if (open || !takeoverOn() || !takeoverPathAllowed(pathname)) return;
    // The 10% holdout (lib/ebay-takeover.ts TAKEOVER_HOLDOUT): never opens; one "hold" event a visit.
    if (takeoverHeldOut()) {
      document.documentElement.dataset.tko = "hold";
      if (!session("mtg-takeover-hold")) {
        session("mtg-takeover-hold", "1");
        send({ k: "hold" });
      }
      return;
    }
    const page = Number(session(PAGES_KEY) ?? 1);
    const wait = nextOpenIn(parseState(session(STATE_KEY)), page, Date.now());
    if (wait == null) return;
    watchTyping();
    let dead = false;
    let timer = 0;
    const region = takeoverRegion(pathRegion, savedRegion());
    regionRef.current = region;
    const contexts = TCG ? [] : takeoverContexts(pathname, readRecent(region));
    // Read the listings ahead (CDN-cached, no eBay call), so the pop-up opens complete when it is due. The TCGplayer arm reads the
    // page's own tiles when it is due (the layout hands them over after the first render).
    const ready = TCG ? null : Promise.all(contexts.map((c) => loadContext(region, c))).then((lists) => mergeTiles(lists));
    const tryOpen = async () => {
      if (dead || !takeoverOn() || !takeoverPathAllowed(window.location.pathname)) return;
      // Never while typing, never over another open dialog (the quick view, the phone menu), and never in a tab the visitor is
      // not looking at: the countdown must be seen, and a "shown" must be a pop-up somebody saw.
      if (visitorBusy() || otherDialogOpen() || document.visibilityState !== "visible") {
        timer = window.setTimeout(tryOpen, 1500);
        return;
      }
      const got = ready ? await ready : tcgTiles(region, window.location.pathname);
      const st = parseState(session(STATE_KEY));
      if (dead || nextOpenIn(st, page, Date.now()) == null) return;
      if (got.length < MIN_TILES) {
        if (!session(SHOWN_KEY)) session(SHOWN_KEY, "-");
        send({ k: "empty", page: pageKind(pathname) });
        return;
      }
      const nth = st.shows + 1;
      session(STATE_KEY, JSON.stringify({ shows: nth, lastPage: page, closedAt: 0 }));
      if (!session(SHOWN_KEY) || session(SHOWN_KEY) === "-") session(SHOWN_KEY, pathname);
      // It takes the visit's one prompt slot, so the sign-in slide, rating card and return nudge stand down this visit.
      session("ce_prompt_slot", "ebay-takeover");
      nthRef.current = nth;
      setTiles(got);
      openedAt.current = Date.now();
      setLeft(CLOSE_LOCK_MS);
      setOpen(true);
      send({ k: "shown", n: got.length, mine: got.filter((t) => t.source !== "hot").length, page: pageKind(pathname), first: page <= 1 ? 1 : 0, nth });
    };
    timer = window.setTimeout(tryOpen, wait);
    return () => {
      dead = true;
      window.clearTimeout(timer);
    };
  }, [pathname, pathRegion, open, closes]);

  const close = useCallback(
    (via: string) => {
      if (Date.now() - openedAt.current < CLOSE_LOCK_MS) return;
      send({ k: "close", t: closeBucket(Date.now() - openedAt.current), via, nth: nthRef.current });
      const st = parseState(session(STATE_KEY));
      session(STATE_KEY, JSON.stringify({ ...st, closedAt: Date.now() }));
      setOpen(false);
      setCloses((c) => c + 1);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const tick = window.setInterval(() => setLeft(Math.max(0, CLOSE_LOCK_MS - (Date.now() - openedAt.current))), 200);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close("esc");
      }
    };
    window.addEventListener("keydown", esc);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    const focusBefore = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("keydown", esc);
      html.style.overflow = before;
      focusBefore?.focus?.();
    };
  }, [open, close]);

  if (!open) return null;
  const locked = left > 0;
  const secs = Math.ceil(left / 1000);
  const mine = tiles.some((t) => t.source !== "hot");
  const oldest = Math.min(...tiles.map((t) => t.fetchedAtMs));
  const onTile = (t: TakeoverTile, pos: number) => {
    send({ k: "click", pos: pos + 1, src: t.source, cents: t.cents, cur: t.currency, nth: nthRef.current });
    try {
      if (TCG) track("buy_click", { retailer: TCGPLAYER_RETAILER, placement: t.single ? "tcgplayer-takeover-single" : "tcgplayer-takeover" });
      else track("buy_click", { retailer: ebayRetailerForHref(t.href, regionRef.current), placement: "ebay-takeover" });
    } catch {
      /* never in the way */
    }
    // Back from eBay's tab, they can leave at once.
    openedAt.current = Math.min(openedAt.current, Date.now() - CLOSE_LOCK_MS);
    setLeft(0);
  };

  return (
    <div
      data-ebay-takeover=""
      onClick={(e) => {
        if (e.target === e.currentTarget) close("outside");
      }}
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(9,9,11,.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom))" }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ebay-takeover-h"
        style={{ position: "relative", width: "100%", maxWidth: 1040, maxHeight: "100%", overflowY: "auto", background: "#fff", color: "#18181b", borderRadius: 18, border: TCG ? "4px solid #2457e0" : "4px solid #f5af02", boxShadow: "0 24px 80px rgba(0,0,0,.55)", padding: "18px 16px 16px", outline: "none" }}
      >
        {/* The label and the close button stay at the top of the panel while the listings scroll under them (a phone shows two of
            the four rows), so once the five seconds are up the way out is always on screen. */}
        <div style={{ position: "sticky", top: -18, zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "-18px -16px 0", padding: "10px 10px 8px 16px", background: "#fff", borderRadius: "18px 18px 0 0" }}>
          <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minWidth: 0 }}>
            <span style={{ flex: "none", background: "#e53238", color: "#fff", borderRadius: 6, padding: "3px 9px", fontSize: 12, fontWeight: 900, letterSpacing: ".02em" }}>{TCG ? "Ad · TCGplayer" : "Ad · eBay"}</span>
            <span style={{ color: "#71717a", fontSize: 12 }}>Paid links: we may earn a commission</span>
          </p>
          <button
            type="button"
            onClick={() => close("x")}
            disabled={locked}
            aria-label={locked ? `You can close this in ${secs} seconds` : "Close"}
            style={{ flex: "none", minWidth: 40, height: 40, padding: "0 12px", borderRadius: 999, border: "1px solid #e4e4e7", background: locked ? "#f4f4f5" : "#fff", color: locked ? "#71717a" : "#18181b", fontSize: 14, fontWeight: 700, cursor: locked ? "not-allowed" : "pointer", fontVariantNumeric: "tabular-nums" }}
          >
            {locked ? `Close in ${secs}` : "✕"}
          </button>
        </div>
        <h2 id="ebay-takeover-h" style={{ margin: "4px 0 2px", fontSize: "clamp(24px, 4.5vw, 34px)", lineHeight: 1.1, fontWeight: 900, letterSpacing: "-.01em" }}>
          {TCG
            ? mine
              ? "🔥 Picked for you on TCGplayer right now"
              : "🔥 Hot Magic sealed on TCGplayer right now"
            : mine
              ? "🔥 Picked for you on eBay right now"
              : "🔥 Hot Magic sealed on eBay right now"}
        </h2>
        <p style={{ margin: 0, color: "#52525b", fontSize: 13.5 }}>
          {TCG
            ? `TCGplayer's cheapest listing from our latest price check${regionRef.current === "us" ? "" : ", converted from US$ (≈)"}. Prices can change.`
            : `Live eBay listings near you, from our latest eBay check (${formatAge(Date.now() - oldest)}). Prices are eBay's own and can change.`}
        </p>
        <div className="ebay-tk-grid">
          {tiles.map((t, i) => (
            <a key={t.id} href={t.href} target="_blank" rel="sponsored nofollow noopener" data-retailer={TCG ? "tcgplayer_takeover" : "ebay_takeover"} onClick={() => onTile(t, i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.image} alt={t.title} width={160} height={160} loading="eager" />
              <b>{t.title}</b>
              <span className="ebay-tk-price">{t.price}</span>
              <span className="ebay-tk-ship">{t.ship}</span>
              <span className="ebay-tk-cta">{TCG ? "View on TCGplayer" : "View on eBay"}</span>
            </a>
          ))}
        </div>
        <button
          type="button"
          onClick={() => close("keep")}
          disabled={locked}
          style={{ display: "block", margin: "4px auto 0", padding: "10px 18px", borderRadius: 999, border: 0, background: "transparent", color: locked ? "#a1a1aa" : "#1d4ed8", fontSize: 14, fontWeight: 600, cursor: locked ? "not-allowed" : "pointer" }}
        >
          {locked ? `Keep browsing MTG Compare in ${secs}…` : "No thanks, keep browsing MTG Compare"}
        </button>
        {/* The Premium line (owner, 2026-12-17; lib/popup-upsell.ts): small, under the close control, a plain link to /premium. */}
        <p style={{ margin: "6px 0 0", textAlign: "center", fontSize: 12, lineHeight: 1.35 }}>
          <a
            href="/premium"
            data-popup-upsell
            onClick={() => {
              notePopupUpsellClick(TCG ? "tcgplayer" : "ebay");
              trackPremium("premium_cta", { surface: "popup-upsell" });
            }}
            style={{ color: "#3f3f46", fontWeight: 600, textDecoration: "underline", textDecorationColor: "#d4d4d8", textUnderlineOffset: 2 }}
          >
            <span aria-hidden style={{ color: "#b7791f" }}>
              ★{" "}
            </span>
            {POPUP_UPSELL_TEXT}
          </a>
        </p>
        <style>{`.ebay-tk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 10px}@media(min-width:768px){.ebay-tk-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}.ebay-tk-grid a{display:flex;flex-direction:column;gap:4px;border:2px solid #e4e4e7;border-radius:14px;padding:10px;color:#18181b;text-decoration:none;min-width:0;background:#fff}.ebay-tk-grid a:hover{border-color:#2563eb;box-shadow:0 4px 16px rgba(37,99,235,.15)}.ebay-tk-grid img{width:100%;aspect-ratio:1/1;height:auto;object-fit:contain;border-radius:10px;background:#f8fafc}.ebay-tk-grid b{font-size:13px;line-height:1.3;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:34px}.ebay-tk-price{font-size:21px;font-weight:900;color:#b91c1c}.ebay-tk-ship{font-size:12px;color:#52525b}.ebay-tk-cta{margin-top:6px;text-align:center;background:#2563eb;color:#fff;border-radius:999px;padding:10px 8px;font-size:15px;font-weight:800}`}</style>
      </div>
    </div>
  );
}

/**
 * pb1 (lib/deals-bubble.ts, lib/xp.ts pb1; owner, 2026-12-19): on a phone the takeover's holdout did not take, the browsers in arm
 * "bubble" get the deals bubble INSTEAD of the pop-up; arm "popup" (the control), desktop and the holdout are exactly as before. The
 * visit's pages are counted for both arms here: the exposure is its 2nd page, `deep` its 3rd.
 *
 * db1 (lib/deals-bubble.ts, lib/xp.ts db1p/db1d; owner, 2026-12-21): while NO takeover runs, the bubble on its own, phones and desktop,
 * against nothing: arm "bubble" gets it from the visit's 2nd page, arm "hold" (the control) gets nothing. A coin per device (db1p under
 * 768px, db1d from 768px), so the two read apart. Both arms count the visit's pages.
 */
function TakeoverOrBubble() {
  const pathname = usePathname() ?? "/";
  const [mode, setMode] = useState<"kit" | "bubble" | null>(null);
  const [view, setView] = useState(0);
  const [phoneTest, setPhoneTest] = useState(false);
  const [db1, setDb1] = useState<string | null>(null);
  const [store, setStore] = useState<BubbleStore>("tcgplayer");
  // The bubble's tiles as last loaded, so a pick knows whether it was a single card (its own placement, lib/ad-singles.ts).
  const bubblePool = useRef<TcgPoolTile[]>([]);
  const region: Region = parseRegion(pathname.split("/")[1]) ?? savedRegion() ?? "us";

  useEffect(() => {
    const now = Date.now();
    if (!takeoverOn(now)) {
      if (!db1Live(now)) return setMode("kit");
      const id = db1Id(window.innerWidth);
      const arm = xpArm(id, now);
      if (!arm) return setMode("kit");
      setDb1(id);
      setPhoneTest(true);
      // Which store fills the bubble: half eBay, half TCGplayer (owner, 2026-12-21), drawn only for a browser that gets one.
      if (arm === "bubble") setStore(bubbleStore());
      setMode(arm === "bubble" ? "bubble" : "kit");
      return;
    }
    if (!takeoverOn() || !pb1Live(now) || !isPhoneWidth(window.innerWidth) || takeoverHeldOut()) {
      setMode("kit");
      return;
    }
    const arm = xpArm(PB1.id, now);
    if (!arm) return setMode("kit");
    setPhoneTest(true);
    if (arm === "bubble") document.documentElement.dataset.tko = "bubble";
    setMode(arm === "bubble" ? "bubble" : "kit");
  }, []);

  useEffect(() => {
    if (!phoneTest) return;
    const v = countBubbleView();
    if (bubbleDue(v) && (!db1 || (takeoverPathAllowed(pathname) && bubblePathAllowed(pathname)))) xpSeen(db1 ?? PB1.id, Date.now(), true);
    setView(v);
  }, [phoneTest, db1, pathname]);

  if (mode === null) return null;
  if (mode === "kit") return <EbayTakeoverShown />;
  if (!view || !takeoverPathAllowed(pathname) || !bubblePathAllowed(pathname)) return null;
  const EBAY = store === "ebay";
  return (
    <DealsBubble
      key={`${pathname}:${store}`}
      site="mtg"
      siteName="MTG Compare"
      what="sealed Magic"
      store={store}
      converted={region !== "us"}
      allHref={EBAY ? ebaySearchUrl("", region, "ebay-bubble") : tcgplayerSearchUrl("", region, "tcgplayer-bubble")}
      view={view}
      load={async () => {
        // The page's TCGplayer pool (components/TakeoverTcgFeed.tsx), cases first, then boxes, then the rest, each in the pool's order.
        // One in three a single card (owner, 2026-12-19; lib/ad-singles.ts): the tiers order the sealed tiles, then the split is dealt.
        const tiered = (s: TcgPoolTile[]) => s.map((t, i) => ({ t, i, tier: sealedTier(t.name) })).sort((a, b) => a.tier - b.tier || a.i - b.i).map(({ t }) => t);
        if (EBAY) {
          // eBay half (owner, 2026-12-21): the same sealed products, cases first, each a tagged eBay search (no eBay price of ours).
          bubblePool.current = tiered(getTcgPool().filter((t) => !isSingle(t)));
          return bubblePool.current.map((t) => ({ key: t.slug, href: ebaySearchUrl(t.name, region, "ebay-bubble"), image: t.imageUrl, name: t.name, price: null }));
        }
        bubblePool.current = remix(getTcgPool(), tiered);
        return bubblePool.current.map((t) => ({ key: t.slug, href: tcgplayerAffiliateUrl(t.url, region, tilePlacement("tcgplayer-bubble", t)), image: t.imageUrl, name: t.name, price: tcgAdPrice(t.priceCents, region, t.fx) }));
      }}
      onPick={(i) =>
        EBAY
          ? track("buy_click", { retailer: ebayRetailer(region), placement: "ebay-bubble" })
          : track("buy_click", { retailer: TCGPLAYER_RETAILER, placement: tilePlacement("tcgplayer-bubble", bubblePool.current[i]) })
      }
      onEvent={(k, v) => track("bubble", { k, v: db1 ? `${v}:${db1}` : v })}
    />
  );
}

/** Never for Premium members (owner, 2026-12-13): see NoPopupsForPremium. */
export function EbayTakeover() {
  return (
    <NoPopupsForPremium>
      <TakeoverOrBubble />
    </NoPopupsForPremium>
  );
}
