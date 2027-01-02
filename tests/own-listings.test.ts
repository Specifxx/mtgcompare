// The home ads and the search box show live listings of the product a visitor opened or searched for (owner, 2027-01-01: "Find a better
// way to show these ads then that you think will actually get clicks"; components/own-listings.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
// JSX under tsx needs React in scope.
(globalThis as unknown as { React: typeof React }).React = React;
import { openedRows } from "../src/components/HomeAds";
import { ownEbayTiles, ownTcgTile, tcgTarget, trustedListings, type OwnListings } from "../src/components/own-listings";
import { QueryEbayBox, queryTiles } from "../src/components/QueryEbayBox";
import { tcgplayerAffiliateUrl } from "../src/lib/affiliate";
import type { AcceptedItem } from "../src/lib/ebay-context";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const TCG = "https://www.tcgplayer.com/product/123/a-booster-box";
const own = (slug: string, ebay = 3, tcg = true): OwnListings => ({
  slug,
  name: `${slug} box`,
  img: "https://x.test/p.jpg",
  tcg: tcg ? { url: TCG, cents: 12345 } : null,
  ebay: Array.from({ length: ebay }, (_, i) => ({ id: `${slug}${i}`, href: `https://www.ebay.com/itm/${i}`, title: `${slug} listing ${i}`, img: "https://i.ebayimg.com/x.jpg", price: `$${100 + i}.00` })),
});
const item = (id: string, value: string, condition?: string) => ({ id, title: "Booster Box Sealed", href: `https://www.ebay.com/itm/${id}`, imageUrl: "https://i.ebayimg.com/x.jpg", price: { value, currency: "USD" }, condition }) as unknown as AcceptedItem;

test("the listings to trust: cheapest first, and none when the first is far under what the shops ask", () => {
  const floor = { value: 60, currency: "USD", bestMinCents: 7500 };
  assert.deepEqual(trustedListings([item("low", "65.00"), item("a", "99.00")], "us", floor, null), []);
  assert.deepEqual(trustedListings([item("b", "120.00"), item("a", "99.00"), item("part", "5.00")], "us", floor, null).map((i) => i.id), ["a", "b"]);
  assert.equal(trustedListings([item("a", "99.00"), item("b", "120.00")], "us", null, null, 1).length, 1);
  assert.deepEqual(trustedListings([], "us", null, null), []);
});

test("a TCGplayer link is tagged for the place that shows it, and nothing else is taken for one", () => {
  assert.equal(tcgTarget(tcgplayerAffiliateUrl(TCG, "us", "looked-tcg")), TCG);
  assert.equal(tcgTarget("https://x.test/?u=https%3A%2F%2Fevil.test%2F"), null);
  assert.equal(tcgTarget("nonsense"), null);
  const t = ownTcgTile(own("a"), "us", "home-hero-tcg")!;
  assert.match(t.href, /sharedid=mtg-us-home-hero-tcg/);
  assert.match(t.price!, /123\.45/);
  assert.match(ownTcgTile(own("a"), "au", "home-hero-tcg")!.price!, /US\$123\.45/);
  assert.equal(ownTcgTile(own("a", 1, false), "us", "home-hero-tcg"), null);
});

test("the home cards open with what the visitor opened; the hero's two listings are not shown again", () => {
  const r = openedRows([own("a"), own("b"), own("c", 0)], "us");
  assert.deepEqual(r.tcg.map((t) => t.key), ["otb", "otc"]);
  assert.deepEqual(r.ebay.map((t) => t.key), ["ea1", "ea2", "eb0"]);
  assert.deepEqual(openedRows([], "us"), { tcg: [], ebay: [] });
  const ads = src("src/components/HomeAds.tsx");
  assert.match(ads, /ownTcg \?\? \(mine \?/, "nothing opened: the case and the box as before");
  assert.match(ads, /ownEbay \?\? live \?\?/);
  assert.match(ads, /<div className="ha-browse" \/>/, "the cards' height is held while they are read");
});

test("the search box: TCGplayer's price then eBay's for each first result; the words' own searches when there is none", () => {
  assert.deepEqual(queryTiles([own("a"), own("b", 1, false)], "us").map((t) => t.shop), ["tcg", "ebay", "ebay"]);
  const wait = renderToStaticMarkup(React.createElement(QueryEbayBox, { region: "us", q: "box", picks: ["a", "b"] }));
  assert.match(wait, /min-h-\[9\.5rem\]/);
  assert.doesNotMatch(wait, /<a /);
  assert.match(renderToStaticMarkup(React.createElement(QueryEbayBox, { region: "us", q: "box", picks: [] })), /Check “box” on eBay/);
});

test("held data only: no eBay API, no Amazon, no estimate; eBay's tiles keep their price and title", () => {
  const code = src("src/components/own-listings.ts").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /amazon|estimate|api\.ebay/i);
  assert.match(code, /a\.stale \? \[\]/);
  assert.deepEqual(ownEbayTiles(own("a", 1))[0], { key: "ea0", href: "https://www.ebay.com/itm/0", img: "https://i.ebayimg.com/x.jpg", name: "a listing 0", price: "$100.00" });
});
