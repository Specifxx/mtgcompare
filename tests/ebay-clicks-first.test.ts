// The eBay import's buy-click priority, empty-search cache and clicked-first pass (owner, 2026-12-09: "give dexcompare and mtgcompare
// these spare calls and have their ebay prices update even more frequently ... in the best strategic way"; ported from DexCompare).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLICKED_EMPTY_SKIP_DAYS,
  capsFromEnv,
  clickedItemKeys,
  clickScores,
  EMPTY_SKIP_DAYS,
  emptyCached,
  itemKeys,
  MAX_DAILY_CAP,
  perProductFeeds,
  RECENT_CLICK_WEIGHT,
  runImport,
} from "../src/lib/ebay-import";
import { feedKey } from "../src/lib/ebay-context";
import { fakeDb, harness, json, NOW, okToken, planRow } from "./helpers/ebay-fakes";

const DAY = 86_400_000;
const usd = (n: number) => Math.round(n * 100);
const search = (url: string) => new URL(url).searchParams.get("q") ?? "";

test("the ceiling is 4,200 a day: the Cyberpunk app's keyset less Cyberpunk Compare's 600 and a reserve", () => {
  assert.equal(MAX_DAILY_CAP, 4200);
  assert.equal(capsFromEnv({ EBAY_DAILY_CAP: "9999" }).daily, 4200);
  assert.equal(capsFromEnv({}).daily, 2500);
});

test("clickScores: 28-day buy clicks plus the last 7 days' again, weighted; nothing for no clicks or a broken file", () => {
  const c = clickScores({ clicks: { a: [10, 4], b: [0, 0], c: [3, 0], d: undefined } });
  assert.equal(c.get("a"), 10 + RECENT_CLICK_WEIGHT * 4);
  assert.equal(c.get("c"), 3);
  assert.ok(!c.has("b") && !c.has("d"));
  assert.equal(clickScores(null).size, 0);
});

test("clicked products are searched first, most earning first (clicks × price × market weight), then the rest in the old order", () => {
  const rows = [
    planRow("collector-booster-box", "US", usd(500), { id: "dear", name: "Duskmourn Collector Booster Box", slug: "dear" }),
    planRow("play-booster-box", "US", usd(150), { id: "popular", name: "Foundations Play Booster Box", slug: "popular" }),
    planRow("play-booster-box", "US", usd(140), { id: "some", name: "Bloomburrow Play Booster Box", slug: "some" }),
  ];
  const clicks = new Map([["popular", 100], ["some", 5]]);
  assert.deepEqual(clickedItemKeys(rows, clicks).map((k) => k.productId), ["popular", "some"]);
  const feeds = perProductFeeds(rows, itemKeys(rows), "2026-12-09", clicks);
  assert.deepEqual(feeds.slice(0, 2).map((f) => f.feed), [feedKey("EBAY_US", "item", "popular"), feedKey("EBAY_US", "item", "some")]);
  assert.equal(new Set(feeds.map((f) => f.feed)).size, feeds.length, "no product is searched twice");
  assert.deepEqual(perProductFeeds(rows, itemKeys(rows), "2026-12-09").map((f) => f.feed), perProductFeeds(rows, itemKeys(rows), "2026-12-09", new Map()).map((f) => f.feed));
});

test("emptyCached: a week for an ordinary product, two days for one visitors click", () => {
  const f = "EBAY_US|item:x";
  const at = (d: number) => new Map([[f, new Date(NOW - d * DAY)]]);
  assert.equal(EMPTY_SKIP_DAYS, 7);
  assert.equal(CLICKED_EMPTY_SKIP_DAYS, 2);
  assert.equal(emptyCached(f, at(6.9), NOW, false), true);
  assert.equal(emptyCached(f, at(7), NOW, false), false);
  assert.equal(emptyCached(f, at(1.9), NOW, true), true);
  assert.equal(emptyCached(f, at(2), NOW, true), false);
  assert.equal(emptyCached(f, undefined, NOW, true), false);
});

test("clicked first: EBAY_CLICKED_FIRST buys the clicked products' searches BEFORE the fixed feeds, once, inside the run cap; off by default", async () => {
  const rows = [
    planRow("play-booster-box", "US", usd(150), { id: "hot1", name: "Foundations Play Booster Box", slug: "hot1" }),
    planRow("play-booster-box", "US", usd(140), { id: "cold", name: "Bloomburrow Play Booster Box", slug: "cold" }),
  ];
  const order: string[] = [];
  const handler = (url: string) => {
    if (url.includes("/oauth2/token")) return okToken();
    order.push(search(url));
    return json({ itemSummaries: [] });
  };
  const s = await runImport(
    { db: fakeDb(rows), api: harness(handler).deps, env: { EBAY_CLICKED_FIRST: "20", EBAY_RUN_CAP: "60", EBAY_SWEEP_CALLS: "0" }, log: () => {}, clicks: new Map([["hot1", 3]]) },
    { concurrency: 1 },
  );
  assert.ok(order[0].includes("Foundations"), `the clicked product is the first search (got ${order[0]})`);
  assert.equal(order.filter((q) => q.includes("Foundations Play Booster Box")).length, 1, "not bought again at the end of the run");
  assert.equal(s.buckets.items.clickedSearched, 1);
  assert.ok(s.searches <= 60, "the run cap holds with the pass on top");
  order.length = 0;
  await runImport({ db: fakeDb(rows), api: harness(handler).deps, env: { EBAY_RUN_CAP: "60", EBAY_SWEEP_CALLS: "0" }, log: () => {}, clicks: new Map([["hot1", 3]]) }, { concurrency: 1 });
  assert.ok(!order[0].includes("Foundations"), "without the setting the run starts with the fixed feeds, as before");
});

test("run: an empty clicked search is cached two days, a fresh feed is skipped, --force searches anyway", async () => {
  const rows = [planRow("play-booster-box", "US", usd(150), { id: "ghost", name: "Ghostly Play Booster Box", slug: "ghost" })];
  const ghost = feedKey("EBAY_US", "item", "ghost");
  const searched: string[] = [];
  const handler = (url: string) => {
    if (url.includes("/oauth2/token")) return okToken();
    searched.push(search(url));
    return json({ itemSummaries: [] });
  };
  const db = fakeDb(rows);
  const env = { EBAY_CLICKED_FIRST: "20" };
  const clicks = new Map([["ghost", 5]]);
  await runImport({ db, api: harness(handler).deps, env, log: () => {}, clicks }, { only: ["items"], concurrency: 1 });
  assert.equal(db.empties.get(ghost)?.getTime(), NOW, "the empty search is recorded");
  const h2 = harness(handler);
  h2.clock.t = NOW + DAY;
  searched.length = 0;
  const s2 = await runImport({ db, api: h2.deps, env, log: () => {}, clicks }, { only: ["items"], concurrency: 1 });
  assert.ok(!searched.some((q) => q.includes("Ghostly")), "not searched again inside two days");
  assert.equal(s2.buckets.items.clickedSearched, 0);
  const h3 = harness(handler);
  h3.clock.t = NOW + DAY;
  searched.length = 0;
  await runImport({ db, api: h3.deps, env, log: () => {}, clicks }, { only: ["items"], concurrency: 1, force: true });
  assert.ok(searched.some((q) => q.includes("Ghostly")), "--force searches a cached product");
});

test("a pulse (only items, clicked first; Fable review 2026-12-09): the clicked product first, then the uncovered ones, no fixed feed", async () => {
  const rows = [
    planRow("play-booster-box", "US", usd(150), { id: "hot1", name: "Foundations Play Booster Box", slug: "hot1" }),
    planRow("play-booster-box", "US", usd(140), { id: "cold", name: "Bloomburrow Play Booster Box", slug: "cold" }),
  ];
  const order: string[] = [];
  const handler = (url: string) => {
    if (url.includes("/oauth2/token")) return okToken();
    order.push(search(url));
    return json({ itemSummaries: [] });
  };
  const s = await runImport(
    { db: fakeDb(rows), api: harness(handler).deps, env: { EBAY_CLICKED_FIRST: "40", EBAY_ITEM_CALLS: "20", EBAY_RUN_CAP: "60", EBAY_SWEEP_CALLS: "0" }, log: () => {}, clicks: new Map([["hot1", 3]]) },
    { only: ["items"], concurrency: 1 },
  );
  assert.ok(order[0].includes("Foundations"), `clicked first (got ${order[0]})`);
  assert.ok(order.some((q) => q.includes("Bloomburrow")), "the uncovered product is searched with what is left");
  assert.equal(order.filter((q) => q.includes("Foundations Play Booster Box")).length, 1);
  assert.equal(s.buckets.chase.planned + s.buckets.sealed.planned + s.buckets.types.planned + s.buckets.sets.planned, 0, "no fixed feed");
  assert.ok(s.searches <= 60);
});
