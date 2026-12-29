import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { changesSince, goodNews, isMove, parseSince, productRef, RIPE_MS, SEEN_MAX, SEEN_TTL_MS, SHOWN_MS, withNoted, withShown, withTracked, type Lookup, type Seen, type SinceState } from "../src/lib/since-visit";
import { justLooked } from "../src/components/account/JustLooked";
import { trackedOf } from "../src/components/account/SinceLastVisit";
import { PENDING_MS, takePendingOwn, writePendingOwn } from "../src/lib/vault";

// DECISIONS.md, "Reasons to come back: your account" (2026-12-28).

const NOW = Date.parse("2026-12-28T12:00:00Z");
const DAY = 86_400_000;
const seen = (slug: string, c: number | null, t = NOW - 2 * DAY): Seen => ({ id: `id-${slug}`, r: "us", slug, n: slug, img: null, c, t });
const state = (...s: Seen[]): SinceState => ({ seen: s, shown: null, tally: null });
const at = (p: Record<string, number | null>): Lookup => (_r, slug) => p[slug];
const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("only a real move counts, and a fall too big to be true is never called a drop", () => {
  assert.equal(isMove(10000, 9000), "drop");
  assert.equal(isMove(10000, 11000), "up");
  assert.equal(isMove(10000, 9800), null, "under 3%");
  assert.equal(isMove(500, 460), null, "under 50 cents");
  assert.equal(isMove(10000, 2000), null, "80% off is a wrong listing");
  assert.equal(isMove(null, 5000), "back");
  assert.equal(isMove(5000, null), null, "sold out is not a price");
});

test("changes: falls first and biggest first, then back in stock, then rises; this visit's prices and very old ones say nothing", () => {
  const list = changesSince(
    [seen("up", 100_00), seen("small", 100_00), seen("big", 100_00), seen("back", null), seen("same", 100_00), seen("gone", 100_00), seen("fresh", 100_00, NOW - RIPE_MS + 1), seen("old", 100_00, NOW - SEEN_TTL_MS - 1)],
    NOW,
    at({ up: 120_00, small: 95_00, big: 80_00, back: 50_00, same: 100_00, fresh: 50_00, old: 50_00 }),
  );
  assert.deepEqual(list.map((c) => `${c.slug}:${c.kind}`), ["big:drop", "small:drop", "back:back", "up:up"]);
  assert.equal(goodNews(list), 3, "the header counts good news only");
});

test("once shown, today's prices are the new starting point and the list stands for a day", () => {
  const s = state(seen("a", 100_00), seen("b", 100_00));
  const price = at({ a: 80_00, b: 100_00 });
  const shown = withShown(s, changesSince(s.seen, NOW, price), NOW);
  assert.equal(shown.tally?.n, 0);
  assert.equal(shown.seen[0]!.c, 80_00);
  assert.equal(changesSince(shown.seen, NOW + DAY, price).length, 0, "not told twice");
  const reload = withShown(shown, [], NOW + 60_000);
  assert.deepEqual(reload.shown?.list.map((c) => c.slug), ["a"], "a reload keeps it");
  assert.equal(reload.shown?.at, NOW, "without starting the day again");
  assert.equal(withShown(shown, [], NOW + SHOWN_MS + 1).shown, null);
});

test("opening a product remembers its price, newest first, and settles its news", () => {
  let s: SinceState = { ...state(seen("a", 100_00), seen("b", 100_00)), tally: { at: NOW, n: 1 } };
  s = withNoted(s, seen("b", 80_00, NOW));
  assert.deepEqual(s.seen.map((x) => x.slug), ["b", "a"]);
  assert.equal(s.tally, null, "the header counts again");
  for (let i = 0; i < SEEN_MAX + 5; i++) s = withNoted(s, seen(`p${i}`, 1000, NOW));
  assert.equal(s.seen.length, SEEN_MAX);
});

test("a product passed through on the way to the visitor's own market is kept once, and a market they chose later stays", () => {
  const us = seen("box", 100_00, NOW);
  const uk = (t: number): Seen => ({ ...us, r: "uk", c: 90_00, t });
  assert.deepEqual(withNoted(state(us), uk(NOW + 900)).seen.map((x) => x.r), ["uk"]);
  assert.deepEqual(withNoted(state(us), uk(NOW + 60_000)).seen.map((x) => x.r), ["uk", "us"]);
});

test("watched and owned products start from today's price, once, and only where the site has a page", () => {
  const tracked = trackedOf(
    [{ id: "1", name: "Box", href: "/us/p/box", image: null, market: "US", currency: "USD", addedCents: 1, qty: 1, addedAt: "" }, { id: "card:9", name: "Card", href: "/card-prices/set/card", image: null, market: "US", currency: "USD", addedCents: 1, qty: 1, addedAt: "" }],
    [{ id: "w", kind: "price", region: "UK", targetCents: 1, name: "Tin", path: "/{r}/p/tin", priceCents: 1, notifiedAt: null }, { id: "w2", kind: "price", region: "US", targetCents: 1, name: "Box", path: "/us/p/box", priceCents: 1, notifiedAt: null }],
  );
  assert.deepEqual(tracked.map((t) => `${t.r}/${t.slug}`), ["us/box", "uk/tin"]);
  const s = withTracked(state(seen("box", 100_00)), tracked, NOW, at({ box: 90_00, tin: null }));
  assert.equal(s.seen.length, 2);
  assert.equal(s.seen[0]!.c, 100_00, "a price they saw is not overwritten");
  assert.equal(s.seen[1]!.c, null, "sold out today: back in stock will be news");
});

test("storage is untrusted: anything malformed is dropped", () => {
  assert.deepEqual(parseSince("nonsense").seen, []);
  assert.deepEqual(parseSince(null).seen, []);
  const s = parseSince(JSON.stringify({ seen: [seen("ok", 100), { ...seen("x", 1), r: "zz" }, { ...seen("y", 1), slug: "../a" }, null, { ...seen("img", -5), img: "javascript:x" }], shown: { at: 1, list: [null, { ...seen("a", 1), kind: "huge", to: 5 }] }, tally: { at: "x", n: 1 } }));
  assert.deepEqual(s.seen.map((x) => x.slug), ["ok", "img"]);
  assert.equal(s.seen[1]!.c, null);
  assert.equal(s.seen[1]!.img, null);
  assert.equal(s.shown, null);
  assert.equal(s.tally, null);
  assert.equal(productRef("/us/browse"), null);
  assert.equal(productRef("https://evil.example/us/p/a"), null);
});

test("'you were looking at these': recent, priced, and not already followed; three at most", () => {
  const rows = justLooked([seen("a", 100), seen("sold", null), seen("own", 100), { ...seen("noid", 100), id: "" }, seen("old", 100, NOW - 15 * DAY), seen("b", 100), seen("c", 100), seen("d", 100)], new Set(["us/own"]), NOW);
  assert.deepEqual(rows.map((r) => r.slug), ["a", "b", "c"]);
});

test("'I own this' tapped signed out is finished once, on that product, within two hours", () => {
  const mem = new Map<string, string>();
  const g = globalThis as unknown as { window?: unknown; localStorage?: unknown };
  const before = { w: Object.getOwnPropertyDescriptor(g, "window"), l: Object.getOwnPropertyDescriptor(g, "localStorage") };
  const ls = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  Object.defineProperty(g, "localStorage", { value: ls, configurable: true });
  Object.defineProperty(g, "window", { value: { localStorage: ls }, configurable: true });
  try {
    writePendingOwn("US:1", NOW);
    assert.equal(takePendingOwn("US:2", NOW), false);
    assert.equal(takePendingOwn("US:1", NOW + 60_000), true);
    assert.equal(takePendingOwn("US:1", NOW + 60_000), false, "once");
    writePendingOwn("US:1", NOW);
    assert.equal(takePendingOwn("US:1", NOW + PENDING_MS + 1), false);
  } finally {
    for (const [k, d] of [["window", before.w], ["localStorage", before.l]] as const) d ? Object.defineProperty(g, k, d) : delete (g as Record<string, unknown>)[k];
  }
});

test("it stays in the browser, off the server and out of the way", () => {
  const lib = read("lib/since-visit.ts");
  assert.doesNotMatch(lib, /fetch\(|sendBeacon/, "the comparison sends nothing");
  const header = read("components/premium/AccountHeaderLink.tsx");
  assert.match(header, /import\("@\/lib\/since-visit"\)/, "loaded only when the browser is idle, for a signed-in member");
  assert.doesNotMatch(header, /^import .*since-visit/m);
  assert.match(header, /if \(!signedIn\) return setNews\(0\);/);
  assert.match(read("components/Recent.tsx"), /clearRecent\(region\);\s+clearSince\(\);/, "\"Clear\" forgets the prices too");
  assert.match(read("app/(site)/privacy/page.tsx"), /the price each one showed/);
});
