// The eBay takeover test (owner, 2026-12-11; lib/ebay-takeover.ts): every visitor, once a visit, 11-25 Dec, 5-second close lock.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CLOSE_LOCK_MS,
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

test("it runs 11-25 Dec 2026 only, and the Vercel variable switches it off", () => {
  assert.equal(TAKEOVER.end - TAKEOVER.start, 14 * 24 * 3600e3 + PAUSED_HOURS * 3600e3, "14 days plus every hour it was paused");
  // Paused for the Google core update (owner, 11 Dec): the switch wins over the window.
  assert.equal(takeoverOn(TAKEOVER.start + 1, undefined), TAKEOVER_ON);
  assert.equal(takeoverOn(TAKEOVER.start - 1, undefined), false);
  assert.equal(takeoverOn(TAKEOVER.end, undefined), false, "ends by itself on 25 Dec");
  assert.equal(takeoverOn(TAKEOVER.start + 1, "off"), false);
  assert.equal(takeoverOn(TAKEOVER.start + 1, " OFF "), false);
  assert.equal(CLOSE_LOCK_MS, 5000);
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
