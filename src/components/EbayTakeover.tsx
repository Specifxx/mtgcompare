"use client";
// The eBay takeover test (owner, 2026-12-11; every rule and the off switches are in lib/ebay-takeover.ts, the why in DECISIONS.md).
// A full-screen pop-up of live eBay Magic listings picked for this visitor, once a visit, that cannot be closed for its first five
// seconds. Same code for every visitor and every crawler (no user-agent check: no cloaking). Never while typing.
//
// Events (one Vercel event, `takeover`, never sampled; read in Vercel Web Analytics → Events → takeover, grouped by k):
//   k=shown   {n, mine, page, first}  it opened: tiles, how many were personal, page kind, 1 on the visit's first page
//   k=empty   {page}                   due but fewer than MIN_TILES listings: not shown
//   k=close   {t, via}                 closed: seconds-open bucket (5 | 6-10 | 11-30 | 31+), via x | esc | outside | keep
//   k=click   {pos, src, cents, cur}   a tile: its place in the grid, where it came from (page | viewed | hot), its eBay price
//   k=next    {}                       a visitor who saw it went on to another page in the same visit (the harm read)
// and for every tile click a buy_click {retailer, placement: "ebay-takeover"}, so Empire HQ's placement reads count it.
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ebayRetailerForHref } from "@/lib/affiliate";
import { acceptResponse, formatAge, formatPrice, listingsUrl, parseRegion, shipLabel } from "@/lib/ebay-context";
import {
  CLOSE_LOCK_MS,
  MIN_TILES,
  NEXT_KEY,
  PAGES_KEY,
  SHOWN_KEY,
  closeBucket,
  mergeTiles,
  openDelay,
  pageKind,
  takeoverContexts,
  takeoverOn,
  takeoverPathAllowed,
  takeoverRegion,
  type TakeoverContext,
  type TakeoverTile,
} from "@/lib/ebay-takeover";
import { track } from "@/lib/track";
import { visitorBusy, watchTyping } from "@/lib/visitor-busy";
import { readRecent } from "@/components/Recent";
import type { Region } from "@/lib/regions";

function send(props: Record<string, string | number>): void {
  try {
    track("takeover", props);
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

export function EbayTakeover() {
  const pathname = usePathname() ?? "/";
  const [tiles, setTiles] = useState<TakeoverTile[]>([]);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(CLOSE_LOCK_MS);
  const openedAt = useRef(0);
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

  useEffect(() => {
    if (!takeoverOn() || !takeoverPathAllowed(pathname) || session(SHOWN_KEY)) return;
    watchTyping();
    let dead = false;
    let timer = 0;
    const first = Number(session(PAGES_KEY) ?? 1) <= 1;
    const region = takeoverRegion(pathRegion, savedRegion());
    regionRef.current = region;
    const contexts = takeoverContexts(pathname, readRecent(region));
    // Read the listings straight away (CDN-cached, no eBay call), so the pop-up opens complete when it is due.
    const ready = Promise.all(contexts.map((c) => loadContext(region, c))).then((lists) => mergeTiles(lists));
    const tryOpen = async () => {
      if (dead || session(SHOWN_KEY) || !takeoverOn() || !takeoverPathAllowed(window.location.pathname)) return;
      // Never while typing, never over another open dialog (the quick view, the phone menu), and never in a tab the visitor is
      // not looking at: the five seconds must be seen, and a "shown" must be a pop-up somebody saw.
      if (visitorBusy() || otherDialogOpen() || document.visibilityState !== "visible") {
        timer = window.setTimeout(tryOpen, 1500);
        return;
      }
      const got = await ready;
      if (dead || session(SHOWN_KEY)) return;
      if (got.length < MIN_TILES) {
        session(SHOWN_KEY, "-");
        send({ k: "empty", page: pageKind(pathname) });
        return;
      }
      session(SHOWN_KEY, pathname);
      // It takes the visit's one prompt slot, so the sign-in slide, rating card and return nudge stand down this visit.
      session("ce_prompt_slot", "ebay-takeover");
      setTiles(got);
      openedAt.current = Date.now();
      setLeft(CLOSE_LOCK_MS);
      setOpen(true);
      send({ k: "shown", n: got.length, mine: got.filter((t) => t.source !== "hot").length, page: pageKind(pathname), first: first ? 1 : 0 });
    };
    timer = window.setTimeout(tryOpen, openDelay(first));
    return () => {
      dead = true;
      window.clearTimeout(timer);
    };
    // Once per page: a client-side page change re-arms it (it still shows at most once a visit).
  }, [pathname, pathRegion]);

  const close = useCallback(
    (via: string) => {
      if (Date.now() - openedAt.current < CLOSE_LOCK_MS) return;
      send({ k: "close", t: closeBucket(Date.now() - openedAt.current), via });
      setOpen(false);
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
    send({ k: "click", pos: pos + 1, src: t.source, cents: t.cents, cur: t.currency });
    try {
      track("buy_click", { retailer: ebayRetailerForHref(t.href, regionRef.current), placement: "ebay-takeover" });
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
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(9,9,11,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: "max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom))" }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ebay-takeover-h"
        style={{ position: "relative", width: "100%", maxWidth: 920, maxHeight: "100%", overflowY: "auto", background: "#fff", color: "#18181b", borderRadius: 18, boxShadow: "0 24px 80px rgba(0,0,0,.45)", padding: "18px 16px 16px", outline: "none" }}
      >
        {/* The label and the close button stay at the top of the panel while the listings scroll under them (a phone shows two of
            the four rows), so once the five seconds are up the way out is always on screen. */}
        <div style={{ position: "sticky", top: -18, zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "-18px -16px 0", padding: "10px 10px 8px 16px", background: "#fff", borderRadius: "18px 18px 0 0" }}>
          <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minWidth: 0 }}>
            <span style={{ flex: "none", background: "#fde68a", color: "#713f12", borderRadius: 6, padding: "2px 8px", fontSize: 12, fontWeight: 800 }}>Ad · eBay</span>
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
        <h2 id="ebay-takeover-h" style={{ margin: "4px 0 2px", fontSize: 24, lineHeight: 1.2, fontWeight: 900 }}>
          {mine ? "Picked for you on eBay right now" : "Hot Magic sealed on eBay right now"}
        </h2>
        <p style={{ margin: 0, color: "#52525b", fontSize: 13.5 }}>
          Live eBay listings near you, from our latest eBay check ({formatAge(Date.now() - oldest)}). Prices are eBay&apos;s own and can change.
        </p>
        <div className="ebay-tk-grid">
          {tiles.map((t, i) => (
            <a key={t.id} href={t.href} target="_blank" rel="sponsored nofollow noopener" data-retailer="ebay_takeover" onClick={() => onTile(t, i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.image} alt={t.title} width={160} height={160} loading="eager" />
              <b>{t.title}</b>
              <span className="ebay-tk-price">{t.price}</span>
              <span className="ebay-tk-ship">{t.ship}</span>
              <span className="ebay-tk-cta">View on eBay</span>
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
        <style>{`.ebay-tk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 10px}@media(min-width:768px){.ebay-tk-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}.ebay-tk-grid a{display:flex;flex-direction:column;gap:4px;border:1px solid #e4e4e7;border-radius:14px;padding:10px;color:#18181b;text-decoration:none;min-width:0;background:#fff}.ebay-tk-grid a:hover{border-color:#2563eb;box-shadow:0 4px 16px rgba(37,99,235,.15)}.ebay-tk-grid img{width:100%;aspect-ratio:1/1;height:auto;object-fit:contain;border-radius:10px;background:#f8fafc}.ebay-tk-grid b{font-size:13px;line-height:1.3;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:34px}.ebay-tk-price{font-size:17px;font-weight:800}.ebay-tk-ship{font-size:12px;color:#52525b}.ebay-tk-cta{margin-top:4px;text-align:center;background:#2563eb;color:#fff;border-radius:999px;padding:7px 8px;font-size:13px;font-weight:700}`}</style>
      </div>
    </div>
  );
}
