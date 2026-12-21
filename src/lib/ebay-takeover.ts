// THE eBAY TAKEOVER TEST (owner, 2026-12-11: "a crazy intrusive ad for eBay on MTG Compare … very hard to escape … you have to wait
// 5 seconds to close it … on your mobile phone … on your PC … a bunch of products from eBay … tailored to the user … run this for 2
// weeks, for every user … see how much revenue we can get from this … deploy it immediately").
//
// A deliberate, owner-ordered exception to the standing pop-up rules (one prompt a visit, corner cards only, no interstitials;
// lib/prompt-slot.ts, components/TcgSalePopup.tsx, DECISIONS.md 2026-12-11) for THIS test only. What still holds:
//   • never while the visitor is typing (lib/visitor-busy.ts) and never on top of another open dialog;
//   • eBay only, never Amazon; every tile is eBay's affiliate URL EXACTLY as the daily import stored it (EPN campaign 5339155912,
//     customid mtg-<market>-<feed>), labelled Ad, rel sponsored; prices are the listings' own, with their age, never converted;
//   • no new eBay API call: it reads the same CDN-cached /api/ebay/<region>?c=… feeds every strip reads;
//   • the SAME code for every visitor and every crawler. NO user-agent check, no bot exemption: hiding it from Googlebot would be
//     cloaking. Known risk, stated to the owner: Google demotes intrusive interstitials on phones, and a core update is rolling
//     out (Dec 2026), so MTG Compare's Google traffic may fall while this runs. To soften it without breaking the spec, a visit's
//     FIRST page waits FIRST_PAGE_MS (a search visitor sees the page they came for first), later pages LATER_PAGE_MS.
//
// RiftCompare is the control (owner, 2026-12-11: "Rift compare is like the control where we don't do any tests at all"): every MTG
// visitor gets this, so the read is MTG before/after against Rift over the same days, plus the events below.
//
// Pure: no React, no fetch, no storage, so the rules are tested (tests/ebay-takeover.test.ts). DexCompare's TCGplayer twin reuses
// the shape: TAKEOVER window/switch, takeoverContexts → mergeTiles, CLOSE_LOCK_MS.
//
// OFF SWITCHES (any one stops it): TAKEOVER_ON = false here; the Vercel variable NEXT_PUBLIC_EBAY_TAKEOVER=off (takes effect at the
// next build); or the clock: it ends by itself at TAKEOVER.end (16 Dec 2026 00:00 UTC plus PAUSED_HOURS; owner 11 Dec 09:16 UTC:
// "Let's make the intrusive ads test 5 days please. I think 2 weeks is too long" — was 25 Dec).

// CORE UPDATE PAUSES (owner, 11 Dec: off ONLY while Google's core update is actually rolling out, "why can't U turn it on now").
// Log: off 11 Dec 05:50 UTC to 07:40 UTC (the update was only pre-announced). The end moves later by every hour it is off, so the
// test keeps its 5 days. When the Search Status Dashboard shows the update STARTED: set false and release at once; when it shows
// it COMPLETED: set true, add the hours off to PAUSED_HOURS, release.
import { CORE_QUIET } from "./core-quiet";
import { isSingle, mixSingles } from "./ad-singles";
export const TAKEOVER_ON = false; // OFF (owner, 2026-12-20: pop-ups hurt the sites; reversible)
export const PAUSED_HOURS = 2;
// KEPT ON (owner, 2026-12-16 07:39 UTC: "action all of your recommendations … deploy it urgently"; the 11-16 Dec read: human earnings
// +53%, TCGplayer tiles 3.6% clicks per show vs eBay 0.4%). The TCGplayer version leads; second window to 16 Jan 2027 (PAUSED_HOURS
// no longer counts: any later core-update pause is CORE_QUIET, which stops it). Not open-ended: a new end needs the owner.
export const TAKEOVER = { start: Date.UTC(2026, 11, 11, 0, 0), end: Date.UTC(2027, 0, 16, 0, 0) };

// ── VERSION 2, MORE OFTEN AND HARDER TO SKIP (owner, 2026-12-11 08:00 UTC: "Can we make the ads even more intrusive and show up
// more frequently"). Every event carries v=2 from this release; v absent = version 1 (11 Dec 05:25-08:15 UTC: once a visit, 5 s
// lock, first page 8 s, later pages 2.5 s). What still holds: it can always be closed once the countdown ends (a real ✕, Escape, a
// tap outside, "No thanks"), nothing makes a visitor click an ad by accident, no redirects, the back button is left alone, never
// while typing, never on checkout or form pages, eBay only and tagged, and the core-update off switch above.
// VERSION 3 (owner, 2026-12-11 08:35 UTC: "Make it a 5 second timer pls"): the close lock goes back to 5 s; everything else of
// version 2 (frequency, look) stays. Events carry v=3 from this release, so v=2 reads 8 s lock and v=3 reads 5 s lock.
// VERSION 4 (owner, 2026-12-15 11:44 UTC: "can we make the tcgplayer pop up ads ebay on dex instead and the MTGcompare ones tcgplayer
// now? switch immediately I want to do a quick A/B test before they switch off"): the same pop-up, timing and 5 s lock, but the tiles
// are TCGplayer sealed products (the rails' most-popular list plus the newest sets' strip, the page's own product and the products
// viewed first), tagged through Impact under placement "tcgplayer-takeover". Events carry v=4 and net=tcg; v=3 = the eBay arm.
// VERSION 5 (owner, 2026-12-16): version 4 kept on as the lead after the test ended on 16 Dec 02:00 UTC; events carry v=5 so the
// kept-on period reads apart from the 15-16 Dec A/B.
// CALMER from 19 Dec 2026 (owner, after a visitor wrote "a really annoying site with mandatory pop up ads, with countdown timers …
// avoid it": "make the pop-ups less mandatory … like 3 seconds"): the close lock is 3 s (was 5), a close stays closed on that page
// (the same-page repeat is off: SAME_PAGE_REPEAT), and at most 6 a visit (was 8). Events carry v=6 from here.
// TONED DOWN from 19 Dec 2026 (owner, after the pop-up retention read: pages per phone visit -26%, a third of shows ended with the
// tab hidden; "Tone it down then please. And also reduce the time - make it less than 5 seconds"): never on the visit's first
// (landing) page, then the 2nd and 4th page, at most 2 a visit, lock 2 s. Events carry v=7 from here.
// VERSION 8, NO TIMER (owner, 2026-12-20: "I think it's scaring a lot of people away … make it more subtle … maybe we even just get
// rid of the timer altogether"): no lock at all, ✕/Escape/a tap outside close it at once, and the dim is lighter (50%). Timing is v7's.
// Never put a countdown back without the owner.
export const TAKEOVER_VERSION = 8;
export type TakeoverNetwork = "ebay" | "tcgplayer";
/** Which network fills the pop-up. "ebay" puts the eBay version back exactly as it was (v=3 events then need TAKEOVER_VERSION 3). */
export const TAKEOVER_NETWORK: TakeoverNetwork = "tcgplayer";
/** The close button (and Escape, and a tap outside) do nothing for this long after the pop-up opens. v1: 5000, v2: 8000, v3: 5000, v7: 2000.
 *  0 since v8 (owner, 20 Dec 2026: no timer). */
export const CLOSE_LOCK_MS = 0;
/** Unused since v7 (never on the landing page); kept for the record. A visit's first page. v1: 8000. */
export const FIRST_PAGE_MS = 6000;
/** A later page of the visit that is due. v1: 2500. */
export const LATER_PAGE_MS = 2000;
/** It shows again on every PAGE_EVERY-th page view after the last show (v1: once a visit). */
export const PAGE_EVERY = 2;
/** A visitor still on the same page this long after closing it sees it again. */
export const REPEAT_AFTER_MS = 60_000;
/** Off since 19 Dec 2026 (v6): once closed, it never comes back on the same page. */
export const SAME_PAGE_REPEAT = false;
/** Never two shows closer than this, whatever the pages. */
export const MIN_GAP_MS = 30_000;
/** A ceiling a visit (one tab session). */
export const MAX_PER_VISIT = 2;
/** At most this many tiles (2 columns on a phone, 4 on a desktop). */
export const MAX_TILES = 8;
/** Fewer listings than this and it does not open (recorded "empty"). */
export const MIN_TILES = 4;
/** At most this many tiles from any one personal feed, so the hot listings always get some of the grid. */
export const PER_PERSONAL = 3;

/** This visit's shows so far (sessionStorage STATE_KEY). page = the visit's page number of the last show; closedAt = ms. */
export interface TakeoverState {
  shows: number;
  lastPage: number;
  closedAt: number;
}
export const EMPTY_STATE: TakeoverState = { shows: 0, lastPage: 0, closedAt: 0 };

export function parseState(raw: string | null): TakeoverState {
  try {
    const v = JSON.parse(raw ?? "") as Partial<TakeoverState>;
    const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
    return { shows: n(v.shows), lastPage: n(v.lastPage), closedAt: n(v.closedAt) };
  } catch {
    return { ...EMPTY_STATE };
  }
}

/**
 * When it next opens on this page (ms from now), or null for not on this page. `page` is the visit's page number (1 = the first).
 * First show: on the visit's first page it is on after the landing page (never the landing page, v7). After that: on every PAGE_EVERY-th page after the last show, or on the same page
 * REPEAT_AFTER_MS after it was closed; never within MIN_GAP_MS of the last close, never more than MAX_PER_VISIT a visit.
 */
export function nextOpenIn(s: TakeoverState, page: number, now: number, open = false): number | null {
  if (open || s.shows >= MAX_PER_VISIT) return null;
  if (s.shows === 0) return page <= 1 ? null : LATER_PAGE_MS;
  if (!s.closedAt) return null; // still open on another page, or never closed: wait for the close
  const gap = Math.max(0, s.closedAt + MIN_GAP_MS - now);
  if (page - s.lastPage >= PAGE_EVERY) return Math.max(LATER_PAGE_MS, gap);
  if (SAME_PAGE_REPEAT && page === s.lastPage) return Math.max(s.closedAt + REPEAT_AFTER_MS - now, gap, 0);
  return null;
}

export const STATE_KEY = "mtg-takeover-state"; // sessionStorage: TakeoverState (v2)
export const SHOWN_KEY = "mtg-takeover-shown"; // sessionStorage: the page of the visit's first show ("-": that page had too few listings)
export const NEXT_KEY = "mtg-takeover-next"; // sessionStorage: the "came back to another page after seeing it" event was sent
export const PAGES_KEY = "mtg-takeover-pages"; // sessionStorage: pages seen this visit

export function takeoverOn(now = Date.now(), env: string | undefined = process.env.NEXT_PUBLIC_EBAY_TAKEOVER): boolean {
  if (!TAKEOVER_ON || CORE_QUIET) return false;
  if ((env ?? "").trim().toLowerCase() === "off") return false;
  return now >= TAKEOVER.start && now < TAKEOVER.end;
}


/** Where a context came from: the page they are on, products they viewed, or the hottest sealed listings. */
export type TileSource = "page" | "viewed" | "hot";
export interface TakeoverContext {
  context: string;
  source: TileSource;
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

const REGION_SEG = /^(?:au|nz|us|sg|uk|ca|eu)$/;

/**
 * Pages it never opens on: where a visitor is paying us, signing in, or writing to us (Premium checkout, account, cart, the
 * advertiser and store forms, contact and feedback). Interrupting those costs more than an eBay click earns.
 */
const NEVER = /^\/(?:premium|account|cart|advertise|list-your-store|contact|feedback|watches|collection|out|api)(?:\/|$)/;
export function takeoverPathAllowed(path: string): boolean {
  return !NEVER.test(path.split("?")[0]);
}

/**
 * Whose eBay the tiles come from: the page's own region, else (a page without one: the blog, guides, card prices) the region the
 * visitor picked, else the US. Before the 2026-12-11 review every such page showed US listings to everyone.
 */
export function takeoverRegion<R extends string>(pathRegion: R | null, saved: R | null): R | "us" {
  return pathRegion ?? saved ?? "us";
}

/** The page kind, for the events: product, set, type, home or other. */
export function pageKind(path: string): "product" | "set" | "type" | "home" | "other" {
  const seg = path.split("?")[0].split("/").filter(Boolean);
  if (seg.length === 0 || (seg.length === 1 && REGION_SEG.test(seg[0]))) return "home";
  if (seg[1] === "p") return "product";
  if (seg[1] === "sets") return "set";
  if (seg[1] === "type") return "type";
  return "other";
}

/**
 * THE ALGORITHM (simple on purpose): what is this visitor into?
 *   1. the page they are on (a product's own listings, a set's or a product type's sealed listings);
 *   2. the products they viewed on this site in their region (components/Recent.tsx keeps the slugs in their own browser), newest
 *      first, up to three;
 *   3. the region's hottest sealed: the high-end "chase" feed, then generic sealed Magic.
 * Region comes from the path, so every tile is on their own eBay with local sellers (lib/ebay-context.ts MARKETPLACE_OF_REGION).
 * Each item context cascades on the server (item → type → sealed), so a product with no listings of its own still answers.
 */
export function takeoverContexts(path: string, recent: readonly string[]): TakeoverContext[] {
  const seg = path.split("?")[0].split("/").filter(Boolean);
  const out: TakeoverContext[] = [];
  const add = (context: string, source: TileSource) => {
    if (!out.some((c) => c.context === context)) out.push({ context, source });
  };
  const slug = seg[2] && SLUG.test(seg[2]) ? seg[2] : null;
  if (slug && seg[1] === "p") add(`item:${slug}`, "page");
  else if (slug && seg[1] === "sets") add(`set:${slug}`, "page");
  else if (slug && seg[1] === "type") add(`type:${slug}`, "page");
  for (const s of recent.filter((x) => SLUG.test(x)).slice(0, 3)) add(`item:${s}`, "viewed");
  add("chase", "hot");
  add("sealed", "hot");
  return out;
}

export interface TakeoverTile {
  id: string;
  href: string;
  image: string;
  title: string;
  /** eBay's price as returned, spelled (never converted). */
  price: string;
  cents: number;
  currency: string;
  ship: string;
  source: TileSource;
  /** When eBay's data was read (ms), for the tile's age line. */
  fetchedAtMs: number;
  /** A single card's tile (lib/ad-singles.ts): its click reads under the "-single" placement. */
  single?: boolean;
}

/**
 * The grid, from each context's listings in the order takeoverContexts gave: the personal feeds first (at most PER_PERSONAL
 * each), then the hot feeds fill the rest, then anything personal left over. One listing appears once.
 */
export function mergeTiles(lists: readonly (readonly TakeoverTile[])[], max = MAX_TILES): TakeoverTile[] {
  const out: TakeoverTile[] = [];
  const seen = new Set<string>();
  const push = (t: TakeoverTile) => {
    if (out.length < max && !seen.has(t.id)) {
      seen.add(t.id);
      out.push(t);
    }
  };
  for (const l of lists) if (l[0]?.source !== "hot") l.slice(0, PER_PERSONAL).forEach(push);
  for (const l of lists) if (l[0]?.source === "hot") l.forEach(push);
  for (const l of lists) l.forEach(push);
  return out;
}

/** Seconds the pop-up was open before it was closed, in buckets the reader can count: 5, 6-10, 11-30, 31+. */
export function closeBucket(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s <= 5) return "5";
  if (s <= 10) return "6-10";
  if (s <= 30) return "11-30";
  return "31+";
}


// ── The TCGplayer arm (version 4). The layouts hand their TCGplayer tiles (lib/data.ts railTcgplayerTiles + tcgplayerTiles) to the
// pop-up through this browser-side pool (components/TakeoverTcgFeed.tsx), because the pop-up lives in the root layout, above them.
export interface TcgPoolTile {
  slug: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  url: string;
  fx?: Record<string, number>;
  /** "single": a single card (lib/ad-singles.ts, owner 2026-12-19), dealt in one tile in three. */
  kind?: "single";
}
let tcgPool: TcgPoolTile[] = [];
export function setTcgPool(tiles: readonly TcgPoolTile[]): void {
  const fresh = tiles.filter((t) => t && t.slug && t.url && t.imageUrl && t.priceCents > 0);
  const slugs = new Set(fresh.map((t) => t.slug));
  tcgPool = [...fresh, ...tcgPool.filter((t) => !slugs.has(t.slug))];
}
export function getTcgPool(): TcgPoolTile[] {
  return tcgPool;
}

/** The TCGplayer tiles in pop-up order: this product page's own product, then products viewed (newest first), then the pool's own
 *  order (most popular first). One tile per product, at most `max`. Since 2026-12-19 (owner: 1 single to 2 sealed) the pool's single
 *  cards are dealt into every third place after that order is set (lib/ad-singles.ts). */
export function orderTcgTiles(pool: readonly TcgPoolTile[], path: string, recent: readonly string[], max = MAX_TILES): { tile: TcgPoolTile; source: TileSource }[] {
  const seg = path.split("?")[0].split("/").filter(Boolean);
  const here = seg[1] === "p" && seg[2] ? seg[2] : null;
  const out: { tile: TcgPoolTile; source: TileSource }[] = [];
  const seen = new Set<string>();
  const push = (t: TcgPoolTile | undefined, source: TileSource) => {
    if (!t || seen.has(t.slug) || out.length >= max) return;
    seen.add(t.slug);
    out.push({ tile: t, source });
  };
  const sealed = pool.filter((t) => !isSingle(t));
  const bySealed = new Map(sealed.map((t) => [t.slug, t]));
  if (here) push(bySealed.get(here), "page");
  for (const s of recent) push(bySealed.get(s), "viewed");
  for (const t of sealed) push(t, "hot");
  const cards = pool.filter(isSingle).map((tile) => ({ tile, source: "hot" as TileSource }));
  return mixSingles(out, cards, max);
}

/** HOLDOUT (from 16 Dec 2026; the rollout of the owner's "apply the optimal recommendation to all our other sites"): this share of
 *  browsers never sees the takeover, so its NET effect on earnings stays measurable (on Dex it took about a third of the page's
 *  other buy clicks). Drawn once per browser (localStorage `tko-hold`). 0 switches it off. */
export const TAKEOVER_HOLDOUT = 0.1;
export function takeoverHeldOut(rand: () => number = Math.random, share = TAKEOVER_HOLDOUT): boolean {
  if (share <= 0) return false;
  try {
    const kept = localStorage.getItem("tko-hold");
    if (kept === "1" || kept === "0") return kept === "1";
  } catch {
    /* storage refused */
  }
  const held = rand() < share;
  try {
    localStorage.setItem("tko-hold", held ? "1" : "0");
  } catch {
    /* storage refused */
  }
  return held;
}
