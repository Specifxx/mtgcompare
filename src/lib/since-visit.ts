// SINCE YOU LAST LOOKED (2026-12-28, owner: "more incentive for people to come back and keep using our website"; DECISIONS.md,
// "Reasons to come back: your account"). What changed in price on the products this visitor opened, watches or owns.
//
// The browser remembers the price it last showed them (localStorage `ce_since_v1`: product id, address, name, photo, price, when).
// On a later visit those prices are compared with today's, read from the region's browse index (lib/index-client.ts, the CDN-cached
// list the search box uses). Nothing is sent anywhere: the comparison runs here, and no server learns what anyone opened.
//
//   • Product page: noteSeen() writes today's price (Recent.tsx RecentTracker).
//   • Header: countChanges() gives the small number on the account button. It asks for the index only when something was remembered at
//     least RIPE_MS ago, and at most once every TALLY_MS, so an ordinary page view costs nothing.
//   • /account: collectChanges() lists them, and takes the prices shown as the new starting point. The list stays for a day, so a reload
//     or a click through to a product does not lose it.
//
// Only real moves count (isMove): the site's own cheapest price in the product's own region, never converted, never eBay. Pure apart from
// the guarded storage and index helpers at the bottom. The same file on DexCompare and MTG Compare.
import { loadIndex } from "./index-client";
import { isRegion, type Region } from "./regions";

export const SINCE_KEY = "ce_since_v1";
export const SINCE_EVENT = "ce-since-change";
export const SEEN_MAX = 60;
/** A price younger than this is this visit's, not the last one's. */
export const RIPE_MS = 12 * 60 * 60 * 1000;
/** How long a counted number stands before the header asks again. */
export const TALLY_MS = 6 * 60 * 60 * 1000;
/** How long /account keeps a list it has shown. */
export const SHOWN_MS = 24 * 60 * 60 * 1000;
/** A price nobody has looked at for this long says nothing about "last time". */
export const SEEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;
/** A link to another market's page moves the visitor to their own within a second or two (lib/region-boot.ts); the page they passed
 *  through was not looked at, so it must not list the product twice. */
const BOUNCE_MS = 10 * 1000;
/** A visitor's products sit in one region, sometimes two; never load more indexes than that. */
const MAX_REGIONS = 2;

export interface Seen {
  id: string;
  r: Region;
  slug: string;
  n: string;
  img: string | null;
  /** the cheapest price when last shown, in the region's cents; null = nobody had it in stock */
  c: number | null;
  /** when, ms */
  t: number;
}

export type ChangeKind = "drop" | "back" | "up";

export interface Change extends Omit<Seen, "c"> {
  kind: ChangeKind;
  from: number | null;
  to: number;
}

export interface SinceState {
  seen: Seen[];
  shown: { at: number; list: Change[] } | null;
  tally: { at: number; n: number } | null;
}

const EMPTY: SinceState = { seen: [], shown: null, tally: null };

export const seenKey = (s: Pick<Seen, "r" | "slug">) => `${s.r}/${s.slug}`;

/** The region and slug in one of our product addresses ("/us/p/<slug>"), or null. */
export function productRef(path: string | null | undefined): { r: Region; slug: string } | null {
  const m = /^\/([a-z]{2})\/p\/([a-z0-9][a-z0-9-]{0,199})(?:[/?#]|$)/.exec(path ?? "");
  return m && isRegion(m[1]) ? { r: m[1], slug: m[2] } : null;
}

const cents = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.round(x) : null);

function parseSeen(x: unknown): Seen | null {
  const v = x as Seen;
  if (!v || typeof v.slug !== "string" || !productRef(`/${v.r}/p/${v.slug}`) || typeof v.n !== "string" || typeof v.t !== "number") return null;
  return { id: typeof v.id === "string" ? v.id : "", r: v.r, slug: v.slug, n: v.n, img: typeof v.img === "string" && v.img.startsWith("https://") ? v.img : null, c: cents(v.c), t: v.t };
}

/** What storage held, with anything malformed dropped (it came from storage, so it is untrusted). */
export function parseSince(raw: string | null): SinceState {
  try {
    const v = JSON.parse(raw || "null") as { seen?: unknown; shown?: { at?: unknown; list?: unknown } | null; tally?: { at?: unknown; n?: unknown } | null } | null;
    if (!v || !Array.isArray(v.seen)) return EMPTY;
    const list = Array.isArray(v.shown?.list)
      ? v.shown.list.flatMap((x): Change[] => {
          const s = parseSeen(x);
          if (!s) return [];
          const to = cents((x as Change).to);
          const kind = (x as Change).kind;
          return to != null && (kind === "drop" || kind === "back" || kind === "up") ? [{ id: s.id, r: s.r, slug: s.slug, n: s.n, img: s.img, t: s.t, kind, from: cents((x as Change).from), to }] : [];
        })
      : [];
    return {
      seen: v.seen.map(parseSeen).filter((s): s is Seen => !!s).slice(0, SEEN_MAX),
      shown: list.length && typeof v.shown?.at === "number" ? { at: v.shown.at, list } : null,
      tally: typeof v.tally?.at === "number" && typeof v.tally.n === "number" ? { at: v.tally.at, n: v.tally.n } : null,
    };
  } catch {
    return EMPTY;
  }
}

/** A move worth a mention: at least 3% and at least 50 of the smallest unit. A fall past 70% is far likelier a wrong listing than a deal. */
export function isMove(from: number | null, to: number | null): ChangeKind | null {
  if (to == null) return null;
  if (from == null) return "back";
  const by = Math.abs(to - from);
  if (by < 50 || by < from * 0.03) return null;
  if (to > from) return "up";
  return to < from * 0.3 ? null : "drop";
}

/** Today's price of a product, or undefined when the region's list no longer has it. */
export type Lookup = (r: Region, slug: string) => number | null | undefined;

/** Every move since each product was last shown, best news first: the biggest falls, then back in stock, then rises. */
export function changesSince(seen: readonly Seen[], now: number, price: Lookup): Change[] {
  const out: Change[] = [];
  for (const s of seen) {
    const age = now - s.t;
    if (age < RIPE_MS || age > SEEN_TTL_MS) continue;
    const to = price(s.r, s.slug);
    if (to === undefined) continue;
    const kind = isMove(s.c, to);
    if (kind) out.push({ id: s.id, r: s.r, slug: s.slug, n: s.n, img: s.img, t: s.t, kind, from: s.c, to: to! });
  }
  const rank: Record<ChangeKind, number> = { drop: 0, back: 1, up: 2 };
  const size = (c: Change) => (c.from ? Math.abs(c.to - c.from) / c.from : 0);
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || size(b) - size(a));
}

/** What the number on the account button counts: good news only. */
export const goodNews = (list: readonly Change[]): number => list.filter((c) => c.kind !== "up").length;

/** The state after a product page showed `item` at its price: it goes first, and a price they have now seen is no longer news. */
export function withNoted(s: SinceState, item: Seen): SinceState {
  const k = seenKey(item);
  const before = s.seen.find((x) => seenKey(x) === k);
  const wasNews = !!before && !!isMove(before.c, item.c);
  const passedThrough = (x: Seen) => x.slug === item.slug && x.r !== item.r && item.t - x.t < BOUNCE_MS;
  return { ...s, seen: [item, ...s.seen.filter((x) => seenKey(x) !== k && !passedThrough(x))].slice(0, SEEN_MAX), tally: wasNews ? null : s.tally };
}

/** The products to compare: everything remembered, plus watched and owned ones this browser has no price for yet (from today). */
export function withTracked(s: SinceState, tracked: readonly Omit<Seen, "c" | "t">[], now: number, price: Lookup): SinceState {
  const have = new Set(s.seen.map(seenKey));
  const add: Seen[] = [];
  for (const t of tracked) {
    const k = seenKey(t);
    const c = have.has(k) ? undefined : price(t.r, t.slug);
    if (c === undefined) continue;
    have.add(k);
    add.push({ id: t.id, r: t.r, slug: t.slug, n: t.n, img: t.img, c, t: now });
  }
  return add.length ? { ...s, seen: [...s.seen, ...add].slice(0, SEEN_MAX) } : s;
}

/** The state once /account has shown `fresh`: those prices are the new starting point, and the list stands for a day. */
export function withShown(s: SinceState, fresh: readonly Change[], now: number): SinceState {
  const old = s.shown && now - s.shown.at < SHOWN_MS ? s.shown : null;
  const newKeys = new Set(fresh.map(seenKey));
  const list = [...fresh, ...(old?.list ?? []).filter((c) => !newKeys.has(seenKey(c)))];
  const to = new Map(fresh.map((c) => [seenKey(c), c.to]));
  return {
    seen: s.seen.map((x) => (to.has(seenKey(x)) ? { ...x, c: to.get(seenKey(x))!, t: now } : x)),
    shown: list.length ? { at: fresh.length ? now : old!.at, list } : null,
    tally: { at: now, n: 0 },
  };
}

// ── In the browser ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function readSince(): SinceState {
  try {
    return parseSince(localStorage.getItem(SINCE_KEY));
  } catch {
    return EMPTY;
  }
}

function writeSince(s: SinceState): void {
  try {
    localStorage.setItem(SINCE_KEY, JSON.stringify(s));
    window.dispatchEvent(new CustomEvent(SINCE_EVENT));
  } catch {
    /* private window or full storage: nothing is remembered */
  }
}

export function noteSeen(item: Omit<Seen, "t">, now = Date.now()): void {
  const clean = parseSeen({ ...item, t: now });
  if (clean) writeSince(withNoted(readSince(), clean));
}

/** Forget every remembered price (the "Clear" on the recently viewed row). */
export function clearSince(): void {
  writeSince(EMPTY);
}

async function lookupFor(regions: readonly Region[]): Promise<{ price: Lookup; checkedAt: string | null }> {
  const n = new Map<Region, number>();
  for (const r of regions) n.set(r, (n.get(r) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, MAX_REGIONS).map(([r]) => r);
  const loaded = new Map((await Promise.all(top.map((r) => loadIndex(r)))).map((ix) => [ix.region, ix]));
  return { price: (r, slug) => loaded.get(r)?.bySlug.get(slug)?.lowestPriceCents, checkedAt: loaded.get(top[0]!)?.checkedAt ?? null };
}

/** The number for the account button. Loads the index only when there is something from an earlier visit to compare. */
export async function countChanges(now = Date.now()): Promise<number> {
  const s = readSince();
  if (s.tally && now - s.tally.at < TALLY_MS) return s.tally.n;
  const ripe = s.seen.filter((x) => now - x.t >= RIPE_MS && now - x.t <= SEEN_TTL_MS);
  if (!ripe.length) return 0;
  const { price } = await lookupFor(ripe.map((x) => x.r));
  const n = goodNews(changesSince(ripe, now, price));
  writeSince({ ...readSince(), tally: { at: now, n } });
  return n;
}

/** The home page: the good news waiting for this visitor, read without marking it as seen (collectChanges does that once it is on screen).
 *  A list already shown stands for its day and costs no request; the price list loads only when the button's number says there is news. */
export async function peekChanges(now = Date.now()): Promise<Change[]> {
  const n = await countChanges(now);
  const s = readSince();
  if (!n) return s.shown && now - s.shown.at < SHOWN_MS ? s.shown.list.filter((c) => c.kind !== "up") : [];
  const { price } = await lookupFor(s.seen.map((x) => x.r));
  return (withShown(s, changesSince(s.seen, now, price), now).shown?.list ?? []).filter((c) => c.kind !== "up");
}

/** /account: what changed (kept for a day once shown), how many products are being compared, and when their prices were read. */
export async function collectChanges(tracked: readonly Omit<Seen, "c" | "t">[], now = Date.now()): Promise<{ list: Change[]; following: number; checkedAt: string | null }> {
  const s = readSince();
  const regions = [...s.seen, ...tracked].map((x) => x.r);
  if (!regions.length) return { list: [], following: 0, checkedAt: null };
  const { price, checkedAt } = await lookupFor(regions);
  const next = withShown(withTracked(readSince(), tracked, now, price), changesSince(readSince().seen, now, price), now);
  writeSince(next);
  return { list: next.shown?.list ?? [], following: next.seen.length, checkedAt };
}
