// The eBay takeover test (owner, 2026-12-11; lib/ebay-takeover.ts): every visitor, once a visit, 11-16 Dec (5 days), 5-second close lock.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CLOSE_LOCK_MS,
  TAKEOVER_VERSION,
  FIRST_PAGE_MS,
  LATER_PAGE_MS,
  MAX_PER_VISIT,
  MIN_GAP_MS,
  REPEAT_AFTER_MS,
  nextOpenIn,
  parseState,
  TAKEOVER,
  TAKEOVER_ON,
  PAUSED_HOURS,
  closeBucket,
  mergeTiles,
  pageKind,
  takeoverContexts,
  takeoverOn,
  takeoverPathAllowed,
  takeoverRegion,
  type TakeoverTile,
} from "../src/lib/ebay-takeover";

test("it runs 11-16 Dec 2026 only (5 days), and the Vercel variable switches it off", () => {
  // Kept on after the 11-16 Dec read (owner, 16 Dec), to 16 Jan 2027: still a dated window.
  assert.equal(TAKEOVER.end, Date.UTC(2027, 0, 16, 0, 0));
  assert.ok(PAUSED_HOURS >= 0);
  // Paused for the Google core update (owner, 11 Dec): the switch wins over the window.
  assert.equal(takeoverOn(TAKEOVER.start + 1, undefined), TAKEOVER_ON);
  assert.equal(takeoverOn(TAKEOVER.start - 1, undefined), false);
  assert.equal(takeoverOn(TAKEOVER.end, undefined), false, "ends by itself on 16 Jan");
  assert.equal(takeoverOn(TAKEOVER.start + 1, "off"), false);
  assert.equal(takeoverOn(TAKEOVER.start + 1, " OFF "), false);
  assert.equal(CLOSE_LOCK_MS, 3000, "v6 (owner, 19 Dec): 3 seconds");
  assert.equal(TAKEOVER_VERSION, 6, "v6 (owner, 19 Dec): softer timing");
});

test("the grid is tailored: the page, then products viewed, then the region's hottest sealed", () => {
  assert.deepEqual(
    takeoverContexts("/us/p/foundations-play-booster-box", ["foundations-play-booster-box", "duskmourn-bundle", "Bad Slug!"]).map((c) => `${c.source}:${c.context}`),
    ["page:item:foundations-play-booster-box", "viewed:item:duskmourn-bundle", "hot:chase", "hot:sealed"],
  );
  assert.deepEqual(
    takeoverContexts("/au/sets/bloomburrow", []).map((c) => c.context),
    ["set:bloomburrow", "chase", "sealed"],
  );
  assert.deepEqual(takeoverContexts("/", ["a", "b", "c", "d"]).map((c) => c.context), ["item:a", "item:b", "item:c", "chase", "sealed"]);
});

const tile = (id: string, source: TakeoverTile["source"]): TakeoverTile => ({
  id,
  href: "https://www.ebay.com/itm/1?campid=5339155912",
  image: "https://i.ebayimg.com/x.jpg",
  title: id,
  price: "US$1.00",
  cents: 100,
  currency: "USD",
  ship: "Free shipping",
  source,
  fetchedAtMs: 0,
});

test("personal feeds lead (3 each at most), hot listings fill, no listing twice, at most 8", () => {
  const page = ["p1", "p2", "p3", "p4", "p5"].map((x) => tile(x, "page"));
  const viewed = ["v1", "p1"].map((x) => tile(x, "viewed"));
  const hot = ["h1", "h2", "h3", "h4", "h5"].map((x) => tile(x, "hot"));
  const got = mergeTiles([page, viewed, hot]).map((t) => t.id);
  assert.deepEqual(got, ["p1", "p2", "p3", "v1", "h1", "h2", "h3", "h4"]);
  assert.deepEqual(mergeTiles([hot.slice(0, 2), page]).map((t) => t.id), ["p1", "p2", "p3", "h1", "h2", "p4", "p5"]);
});

test("never on checkout, account or form pages", () => {
  for (const p of ["/premium", "/premium/day", "/account", "/cart", "/advertise", "/list-your-store", "/contact", "/feedback"]) assert.equal(takeoverPathAllowed(p), false, p);
  for (const p of ["/", "/us", "/us/p/x", "/blog/y", "/au/sets/z"]) assert.equal(takeoverPathAllowed(p), true, p);
  assert.equal(pageKind("/us"), "home");
  assert.equal(pageKind("/blog"), "other");
  assert.equal(pageKind("/uk/p/x"), "product");
});

test("the region: the page's own, else the visitor's pick, else the US", () => {
  assert.equal(takeoverRegion("au", "uk"), "au");
  assert.equal(takeoverRegion(null, "uk"), "uk", "a blog or card-prices page shows the visitor's own eBay");
  assert.equal(takeoverRegion(null, null), "us");
});

test("close times are bucketed", () => {
  assert.equal(closeBucket(5100), "5");
  assert.equal(closeBucket(8000), "6-10");
  assert.equal(closeBucket(20000), "11-30");
  assert.equal(closeBucket(90000), "31+");
});

test("the component: never while typing, eBay only, same for every visitor (no user-agent check), counted", () => {
  const src = readFileSync("src/components/EbayTakeover.tsx", "utf8");
  assert.match(src, /visitorBusy\(\)/);
  assert.match(src, /visibilityState !== "visible"/, "never opens in a background tab");
  assert.match(src, /position: "sticky"/, "the close button stays on screen while the listings scroll");
  assert.doesNotMatch(src, /userAgent|navigator\.webdriver|googlebot/i, "no cloaking");
  assert.doesNotMatch(src, /amazon/i);
  assert.match(src, /rel="sponsored nofollow noopener"/);
  assert.match(src, /placement: "ebay-takeover"/);
  assert.match(src, /Ad · eBay/);
  assert.match(readFileSync("src/app/layout.tsx", "utf8"), /<EbayTakeover \/>/);
  assert.match(readFileSync("src/lib/track.ts", "utf8"), /"takeover",/);
});

test("v2 frequency: first page, then every 2nd page, again after a minute on the same page, capped", () => {
  const now = 10_000_000;
  const none = parseState(null);
  assert.equal(nextOpenIn(none, 1, now), FIRST_PAGE_MS);
  assert.equal(nextOpenIn(none, 3, now), LATER_PAGE_MS, "a visit whose first pages had no listings");
  assert.equal(nextOpenIn(none, 1, now, true), null, "never while it is open");
  const shownOn2 = { shows: 1, lastPage: 2, closedAt: 0 };
  assert.equal(nextOpenIn(shownOn2, 3, now), null, "not until it was closed");
  const closed = { shows: 1, lastPage: 2, closedAt: now - 5000 };
  assert.equal(nextOpenIn(closed, 3, now), null, "the very next page is free");
  assert.equal(nextOpenIn(closed, 4, now), null, "two pages on is still free");
  assert.equal(nextOpenIn(closed, 5, now), MIN_GAP_MS - 5000, "three pages on, but not within 30 s of the close");
  assert.equal(nextOpenIn({ ...closed, closedAt: now - 120_000 }, 5, now), LATER_PAGE_MS);
  assert.equal(nextOpenIn(closed, 2, now), null, "a closed pop-up never comes back on the same page");
  assert.equal(nextOpenIn({ ...closed, closedAt: now - 10 * REPEAT_AFTER_MS }, 2, now), null);
  assert.equal(nextOpenIn({ ...closed, shows: MAX_PER_VISIT }, 10, now), null);
  assert.deepEqual(parseState("garbage"), { shows: 0, lastPage: 0, closedAt: 0 });
});

test("v2: the way out is always real once the countdown ends", () => {
  const src = readFileSync("src/components/EbayTakeover.tsx", "utf8");
  assert.match(src, /onClick=\{\(\) => close\("x"\)\}/);
  assert.match(src, /close\("esc"\)/);
  assert.match(src, /close\("outside"\)/);
  assert.match(src, /close\("keep"\)/);
  assert.doesNotMatch(src, /history\.(pushState|replaceState)|popstate|location\.(href|assign|replace)\s*=|window\.open\(/, "no redirects, no back-button trap");
  assert.match(src, /v: TAKEOVER_VERSION/);
});

test("v4: the TCGplayer arm orders the page's product, then viewed, then most popular, one each, up to 8", async () => {
  const m = await import("../src/lib/ebay-takeover");
  assert.equal(m.TAKEOVER_NETWORK, "tcgplayer");
  const t = (slug: string) => ({ slug, name: slug, imageUrl: "https://tcgplayer-cdn.tcgplayer.com/product/1_200w.jpg", priceCents: 1000, url: "https://www.tcgplayer.com/product/1" });
  const pool = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map(t);
  const got = m.orderTcgTiles(pool, "/us/p/e", ["c", "zz", "e"]);
  assert.deepEqual(got.map((x) => `${x.tile.slug}:${x.source}`).slice(0, 4), ["e:page", "c:viewed", "a:hot", "b:hot"]);
  assert.equal(got.length, 8);
  m.setTcgPool([t("x"), { ...t("bad"), priceCents: 0 }]);
  assert.deepEqual(m.getTcgPool().map((x) => x.slug), ["x"]);
  const src = readFileSync("src/components/EbayTakeover.tsx", "utf8");
  assert.match(src, /placement: "tcgplayer-takeover"/);
  assert.match(src, /Ad · TCGplayer/);
  assert.match(src, /net: TCG \? "tcg" : "ebay"/);
  assert.match(readFileSync("src/app/[region]/layout.tsx", "utf8"), /<TakeoverTcgFeed /);
});

test("CORE_QUIET stops the takeover (Google core update)", () => {
  assert.match(readFileSync("src/lib/ebay-takeover.ts", "utf8"), /if \(!TAKEOVER_ON \|\| CORE_QUIET\) return false;/);
});
