import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feedGtin,
  parseFeedPrice,
  parseGoogleShoppingFeed,
  parseRobots,
  readGoogleShoppingFeed,
  robotsPathAllowed,
  robotsToken,
  saleActive,
} from "../src/lib/google-shopping-feed";
import { feedItemProduct } from "../src/lib/feeds";
import { identify, isIdentity } from "../src/lib/sealed-title";

// Items as a real shop's feed writes them (Bangerpack's shopping-en.xml, 22 Nov 2026: RSS 2.0, g: namespace, EUR).
const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>Bangerpack.com</title><link>https://bangerpack.com</link><description>Google Shopping</description>
<item>
  <g:id>5</g:id>
  <g:title><![CDATA[Magic: The Gathering The Hobbit – Play Booster Display]]></g:title>
  <g:link>https://bangerpack.com/en/products/destined-rivals-booster</g:link>
  <g:image_link>https://cdn.bangerpack.com/img/5.jpg</g:image_link>
  <g:price>13.99 EUR</g:price>
  <g:availability>in stock</g:availability>
  <g:condition>new</g:condition>
  <g:gtin>196214111172</g:gtin>
  <g:product_type>Pokémon cards &gt; Boosters &amp; packs</g:product_type>
</item>
<item>
  <g:id>25</g:id>
  <g:title>Pokémon Chaos Rising – Booster Display</g:title>
  <g:link>https://bangerpack.com/en/products/chaos-rising-display</g:link>
  <g:price>239.00 EUR</g:price>
  <g:sale_price>219,00 EUR</g:sale_price>
  <g:sale_price_effective_date>2026-12-01T00:00+0100/2026-12-24T23:59+0100</g:sale_price_effective_date>
  <g:availability>preorder</g:availability>
  <g:gtin>196214141049</g:gtin>
</item>
<item>
  <g:id>22</g:id>
  <g:title>Topps NFL Signature Class 2025 – Value Box</g:title>
  <g:link>https://bangerpack.com/en/products/nfl-value-box</g:link>
  <g:price>45.99 EUR</g:price>
  <g:availability>out of stock</g:availability>
  <g:gtin>5053307083302</g:gtin>
</item>
<item>
  <g:id>90</g:id>
  <g:title>Pokémon 151 Booster Box (opened)</g:title>
  <g:link>https://bangerpack.com/en/products/used</g:link>
  <g:price>99.00 EUR</g:price>
  <g:condition>used</g:condition>
</item>
<item>
  <g:id>91</g:id>
  <g:title>Pokémon Surging Sparks Booster</g:title>
  <g:link>https://some-marketplace.example/item/91</g:link>
  <g:price>5.00 EUR</g:price>
</item>
<item>
  <g:id>92</g:id>
  <g:title>Pokémon Prismatic Evolutions – Booster</g:title>
  <g:link>https://bangerpack.com/en/products/pe-booster</g:link>
  <g:price>24.99</g:price>
</item>
</channel></rss>`;

const NOW = new Date("2026-12-11T00:00:00Z");

test("price: the stated ISO code is required; comma and dot decimals both read; never guessed", () => {
  assert.deepEqual(parseFeedPrice("13.99 EUR"), { cents: 1399, currency: "EUR" });
  assert.deepEqual(parseFeedPrice("13,99 EUR"), { cents: 1399, currency: "EUR" });
  assert.deepEqual(parseFeedPrice("EUR 13.99"), { cents: 1399, currency: "EUR" });
  assert.deepEqual(parseFeedPrice("1.299,00 EUR"), { cents: 129900, currency: "EUR" });
  assert.deepEqual(parseFeedPrice("1,299.00 USD"), { cents: 129900, currency: "USD" });
  assert.equal(parseFeedPrice("1.299 EUR"), null, "1,299 or 1.299: a thousandfold doubt is no price");
  assert.deepEqual(parseFeedPrice("1,299 AUD"), { cents: 129900, currency: "AUD" });
  assert.equal(parseFeedPrice("24.99"), null);
  assert.equal(parseFeedPrice("0.00 EUR"), null);
  assert.equal(parseFeedPrice(null), null);
});

test("gtin: kept only with a right check digit", () => {
  assert.equal(feedGtin("196214111172"), "196214111172");
  assert.equal(feedGtin("5053307083301"), "5053307083301");
  assert.equal(feedGtin("5053307083302"), null);
  assert.equal(feedGtin("abc"), null);
  assert.equal(feedGtin("0000000000000"), null);
});

test("sale price: only inside its window; an unreadable window is not trusted", () => {
  const w = "2026-12-01T00:00+0100/2026-12-24T23:59+0100";
  assert.equal(saleActive(w, NOW), true);
  assert.equal(saleActive(w, new Date("2026-12-30T00:00:00Z")), false);
  assert.equal(saleActive(null, NOW), true);
  assert.equal(saleActive("soon", NOW), false);
});

test("parse: new items on the shop's own host with a stated price; the rest counted, not kept", () => {
  const { items, skipped } = parseGoogleShoppingFeed(FEED, "https://bangerpack.com", NOW);
  assert.deepEqual(items.map((i) => i.id), ["5", "25", "22"]);
  assert.deepEqual(skipped, { otherCondition: 1, offHost: 1, noPrice: 1 });
  const [rivals, chaos, nfl] = items;
  assert.equal(rivals.title, "Magic: The Gathering The Hobbit – Play Booster Display");
  assert.equal(rivals.priceCents, 1399);
  assert.equal(rivals.currency, "EUR");
  assert.equal(rivals.availability, "in_stock");
  assert.equal(rivals.gtin, "196214111172");
  assert.equal(rivals.imageUrl, "https://cdn.bangerpack.com/img/5.jpg");
  assert.equal(rivals.productType, "Pokémon cards > Boosters & packs");
  assert.equal(chaos.priceCents, 21900, "sale price inside its window");
  assert.equal(chaos.availability, "preorder");
  assert.equal(nfl.availability, "out_of_stock");
  assert.equal(nfl.gtin, null, "a bad check digit is dropped");
  const later = parseGoogleShoppingFeed(FEED, "https://bangerpack.com", new Date("2027-01-05T00:00:00Z")).items;
  assert.equal(later.find((i) => i.id === "25")!.priceCents, 23900, "regular price once the sale ends");
});

test("parse: Atom entries with <link href> work too", () => {
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom" xmlns:g="http://base.google.com/ns/1.0"><entry><g:id>1</g:id><title>Pokémon Stellar Crown Booster Box</title><link href="https://shop.example.com/p/1"/><g:price>180.00 AUD</g:price><g:availability>in_stock</g:availability></entry></feed>`;
  const { items } = parseGoogleShoppingFeed(atom, "https://example.com", NOW);
  assert.equal(items.length, 1);
  assert.equal(items[0].link, "https://shop.example.com/p/1");
  assert.equal(items[0].availability, "in_stock");
});

test("listing: a pre-order is buyable, a back-order or out of stock is not; MTG Compare's matcher still decides the title", () => {
  const { items } = parseGoogleShoppingFeed(FEED, "https://bangerpack.com", NOW);
  const p = items.map(feedItemProduct);
  assert.deepEqual(p.map((x) => x.variants[0].available), [true, true, false]);
  assert.equal(p[0].currency, "EUR");
  assert.ok(isIdentity(identify(p[0].title, { strict: true })), "a Magic display title is read like any store's");
  assert.ok(!isIdentity(identify(p[1].title, { strict: true })), "a Pokémon display is not Magic");
  assert.ok(!isIdentity(identify(p[2].title, { strict: true })), "a sports card box is not Magic");
});

test("robots: RFC 9309 wildcards, longest match, Allow wins a tie, every * group merged", () => {
  const rules = parseRobots(`
User-agent: Googlebot
Disallow: /

User-agent: *
Disallow: /collections/*/*
Disallow: /*_qbtid*
Allow: /collections/*/feed.xml$

User-agent: Bingbot
User-agent: *
Disallow: /private
`);
  assert.equal(robotsPathAllowed(rules, "/shopping-en.xml"), true);
  assert.equal(robotsPathAllowed(rules, "/collections/pokemon/products.json"), false, "a wildcard Disallow the old prefix reader missed");
  assert.equal(robotsPathAllowed(rules, "/collections/pokemon/feed.xml"), true, "the longer Allow wins");
  assert.equal(robotsPathAllowed(rules, "/collections/pokemon/feed.xml?x=1"), false, "$ anchors the end");
  assert.equal(robotsPathAllowed(rules, "/p?_qbtid=1"), false);
  assert.equal(robotsPathAllowed(rules, "/private/feed.xml"), false, "the second * group counts too");
  assert.equal(robotsPathAllowed(parseRobots("User-agent: *\nDisallow:\n"), "/feed.xml"), true, "an empty Disallow allows");
  assert.equal(robotsPathAllowed(parseRobots("User-agent: *\nDisallow: /feed\nAllow: /feed\n"), "/feed.xml"), true, "Allow wins a tie");
  assert.equal(robotsPathAllowed(parseRobots("User-agent: Googlebot\nDisallow: /\n"), "/feed.xml"), true, "no * group: no rule for us");
});

function fakeFetch(routes: Record<string, { status: number; body?: string }>, seen: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    seen.push(url);
    const r = routes[url] ?? { status: 404 };
    return new Response(r.body ?? "", { status: r.status });
  }) as typeof fetch;
}

const UA = { userAgent: "MTGCompareBot/1.0 (+https://mtgcompare.app)", now: NOW };

test("read: robots of the FEED's host obeyed; a 404 robots allows; one feed request", async () => {
  const seen: string[] = [];
  const ok = await readGoogleShoppingFeed("https://cdn.bangerpack.com/shopping-en.xml", "https://bangerpack.com", "EUR", {
    ...UA,
    fetchImpl: fakeFetch({ "https://cdn.bangerpack.com/shopping-en.xml": { status: 200, body: FEED } }, seen),
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.items.length, 3);
  assert.deepEqual(seen, ["https://cdn.bangerpack.com/robots.txt", "https://cdn.bangerpack.com/shopping-en.xml"]);

  const blocked = await readGoogleShoppingFeed("https://cdn.bangerpack.com/shopping-en.xml", "https://bangerpack.com", "EUR", {
    ...UA,
    fetchImpl: fakeFetch({ "https://cdn.bangerpack.com/robots.txt": { status: 200, body: "User-agent: *\nDisallow: /*.xml$\n" } }),
  });
  assert.equal(blocked.ok, false);
  assert.match(blocked.error!, /disallows/);
});

test("read: unreadable robots reads nothing; 403/429 stop; wrong currency, HTML and http refused", async () => {
  const url = "https://cdn.bangerpack.com/shopping-en.xml";
  const r5 = await readGoogleShoppingFeed(url, "https://bangerpack.com", "EUR", { ...UA, fetchImpl: fakeFetch({ "https://cdn.bangerpack.com/robots.txt": { status: 503 } }) });
  assert.equal(r5.ok, false);
  assert.match(r5.error!, /unreadable/);
  for (const status of [401, 403, 429]) {
    const r = await readGoogleShoppingFeed(url, "https://bangerpack.com", "EUR", { ...UA, fetchImpl: fakeFetch({ [url]: { status } }) });
    assert.equal(r.ok, false);
    assert.match(r.error!, /blocked/);
  }
  const usd = await readGoogleShoppingFeed(url, "https://bangerpack.com", "USD", { ...UA, fetchImpl: fakeFetch({ [url]: { status: 200, body: FEED } }) });
  assert.equal(usd.ok, false);
  assert.match(usd.error!, /EUR/);
  assert.equal(usd.items.length, 0, "a currency mismatch keeps nothing");
  const html = await readGoogleShoppingFeed(url, "https://bangerpack.com", "EUR", { ...UA, fetchImpl: fakeFetch({ [url]: { status: 200, body: "<html>Just a moment...</html>" } }) });
  assert.equal(html.ok, false);
  const http = await readGoogleShoppingFeed("http://cdn.bangerpack.com/shopping-en.xml", "https://bangerpack.com", "EUR", { ...UA, fetchImpl: fakeFetch({}) });
  assert.equal(http.ok, false);
});

// ── Review, 2026-12-11: what a feed nobody vetted can hold ───────────────────

const rss = (items: string) => `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Shop</title><link>https://s.example</link>${items}</channel></rss>`;
const one = (inner: string) => parseGoogleShoppingFeed(rss(`<item><g:id>1</g:id><title>Booster Box</title><link>https://s.example/p/1</link>${inner}</item>`), "https://s.example", NOW);

test("parse: the price inside g:shipping or g:loyalty_program is never the product's price", () => {
  const shipFirst = one(`<g:shipping><g:country>US</g:country><g:service>Standard</g:service><g:price>4.99 USD</g:price></g:shipping><g:price>120.00 USD</g:price>`);
  assert.equal(shipFirst.items[0].priceCents, 12000, "the delivery charge listed first is not the price");
  const member = one(`<g:loyalty_program><g:program_label>club</g:program_label><g:price>90.00 USD</g:price></g:loyalty_program><g:price>120.00 USD</g:price>`);
  assert.equal(member.items[0].priceCents, 12000, "a members' price is not the price");
  const shipOnly = one(`<g:shipping><g:price>4.99 USD</g:price></g:shipping>`);
  assert.equal(shipOnly.items.length, 0, "an item with only a delivery charge has no price");
  assert.equal(shipOnly.skipped.noPrice, 1);
  const html = one(`<description>Great <b>box<br> of cards</description><g:price>120.00 USD</g:price>`);
  assert.equal(html.items[0].priceCents, 12000, "unbalanced HTML in a description does not hide the fields after it");
});

test("parse: an item the file cuts off is not read; a hostile file costs its length, no more", () => {
  const cut = parseGoogleShoppingFeed(rss(`<item><title>A</title><link>https://s.example/a</link><g:price>5.00 USD</g:price></item>`) .replace("</channel></rss>", "") + `<item><title>B</title><link>https://s.example/b</link><g:price>5`, "https://s.example", NOW);
  assert.deepEqual(cut.items.map((i) => i.title), ["A"], "a price cut mid-number is never read");
  const t0 = Date.now();
  parseGoogleShoppingFeed("<rss>" + "<item ".repeat(200_000), "https://s.example", NOW);
  parseGoogleShoppingFeed("<rss><item>" + "<title ".repeat(200_000), "https://s.example", NOW);
  parseGoogleShoppingFeed("<rss><item>" + "<a>".repeat(200_000) + "</item>", "https://s.example", NOW);
  parseGoogleShoppingFeed("<rss><item><title>" + "<![CDATA[".repeat(200_000), "https://s.example", NOW);
  robotsPathAllowed(parseRobots("User-agent: *\nDisallow: /" + "*a".repeat(60) + "$\n"), "/" + "a".repeat(200) + "b");
  assert.ok(Date.now() - t0 < 2000, "linear scans only");
  const deep = parseGoogleShoppingFeed(rss(`<item><title>A</title><link>https://s.example/a</link><g:price>5.00 USD</g:price>${"<x>".repeat(40)}</item><item><title>B</title><link>https://s.example/b</link><g:price>6.00 USD</g:price></item>`), "https://s.example", NOW);
  assert.deepEqual(deep.items.map((i) => i.title), ["B"], "an item nested absurdly deep is dropped, the next one is read");
});

test("parse: a buy link is an http(s) page on the shop's host, whatever the feed says", () => {
  const links = ["https://s.example/ok", "https://www.s.example/ok2", "https://shop.s.example/ok3", "ftp://s.example/x", "javascript:alert(1)//s.example", "https://s.example@evil.example/x", "https://evil.example/?u=s.example", "https://evils.example/x", "https://s.example.evil.example/x", "//s.example/x"];
  const { items, skipped } = parseGoogleShoppingFeed(rss(links.map((l, i) => `<item><g:id>${i}</g:id><title>T${i}</title><link>${l.replace(/&/g, "&amp;")}</link><g:price>5.00 USD</g:price></item>`).join("")), "https://www.s.example", NOW);
  assert.deepEqual(items.map((i) => i.link), links.slice(0, 3));
  assert.equal(skipped.offHost, 7);
});

test("price: a number that could be a thousand times off, or is not one plain number, is no price", () => {
  assert.equal(parseFeedPrice("12.345 USD"), null, "12.345 or 12,345: never guessed");
  assert.equal(parseFeedPrice("0.999 USD"), null);
  assert.deepEqual(parseFeedPrice("1.299.000 IDR"), { cents: 129900000, currency: "IDR" });
  assert.deepEqual(parseFeedPrice("$13.99 USD"), { cents: 1399, currency: "USD" });
  assert.deepEqual(parseFeedPrice("1 299,00 EUR"), { cents: 129900, currency: "EUR" });
  for (const bad of ["1e5 USD", "-5 USD", "5 - 10 USD", "13.99 USD USD", "13.99 eur", "from 13.99 EUR", "1.5.5 USD"]) assert.equal(parseFeedPrice(bad), null, bad);
});

test("sale price: never above the regular price, never in another currency, never from a half-stated window", () => {
  const price = (inner: string) => one(inner).items[0];
  assert.equal(price(`<g:price>10.00 USD</g:price><g:sale_price>12.00 USD</g:sale_price>`).priceCents, 1000);
  const mixed = price(`<g:price>10.00 USD</g:price><g:sale_price>5.00 EUR</g:sale_price>`);
  assert.deepEqual([mixed.priceCents, mixed.currency], [1000, "USD"]);
  assert.equal(price(`<g:price>10.00 USD</g:price><g:sale_price>8.00 USD</g:sale_price><g:sale_price_effective_date>2026-12-01T00:00Z</g:sale_price_effective_date>`).priceCents, 1000, "a start with no end");
  assert.equal(price(`<g:price>10.00 USD</g:price><g:sale_price>8.00 USD</g:sale_price><g:sale_price_effective_date>2026-12-24T00:00Z/2026-12-01T00:00Z</g:sale_price_effective_date>`).priceCents, 1000, "a window that ends before it starts");
  assert.equal(price(`<g:price>10.00 USD</g:price><g:sale_price>8.00 USD</g:sale_price>`).priceCents, 800, "no window: the sale is on");
});

test("availability: only in stock and preorder are ever buyable", () => {
  const states = ["in stock", "In Stock", "in_stock", "preorder", "pre-order", "backorder", "limited availability", "", "out of stock", "discontinued"];
  const { items } = parseGoogleShoppingFeed(rss(states.map((a, i) => `<item><g:id>${i}</g:id><title>T</title><link>https://s.example/${i}</link><g:price>5.00 USD</g:price><g:availability>${a}</g:availability></item>`).join("")), "https://s.example", NOW);
  assert.deepEqual(items.map(feedItemProduct).map((p) => p.variants[0].available), [true, true, true, true, true, false, false, false, false, false]);
});

test("robots: a group naming our own bot is the one we obey; percent escapes compare without case", () => {
  const txt = "User-agent: FeedBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n";
  assert.equal(robotsToken("FeedBot/1.0 (+https://site.example; hi@site.example)"), "feedbot");
  assert.equal(robotsPathAllowed(parseRobots(txt, "feedbot"), "/feed.xml"), false, "a shop that names our bot and says no is obeyed");
  assert.equal(robotsPathAllowed(parseRobots(txt, "otherbot"), "/feed.xml"), true);
  assert.equal(robotsPathAllowed(parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: feedbot\nDisallow: /private\n", "feedbot"), "/feed.xml"), true, "our own group replaces the * group (RFC 9309 2.2.1)");
  assert.equal(robotsPathAllowed(parseRobots("﻿USER-AGENT: *\r\nCrawl-delay: 5\r\nDISALLOW: /feed # ours\r\n"), "/feed.xml"), false, "BOM, CRLF, case, comments and other keys");
  assert.equal(robotsPathAllowed(parseRobots("User-agent: *\nDisallow: /a%2fb\n"), "/a%2Fb/feed.xml"), false);
});

test("read: a robots.txt that refuses us (401/403/429) stops the run before the feed is asked for; our own group is obeyed", async () => {
  const url = "https://cdn.s.example/feed.xml";
  const body = rss(`<item><title>A</title><link>https://s.example/a</link><g:price>5.00 USD</g:price></item>`);
  for (const status of [401, 403, 429]) {
    const seen: string[] = [];
    const r = await readGoogleShoppingFeed(url, "https://s.example", "USD", { userAgent: "FeedBot/1.0", now: NOW, fetchImpl: fakeFetch({ "https://cdn.s.example/robots.txt": { status }, [url]: { status: 200, body } }, seen) });
    assert.equal(r.ok, false);
    assert.match(r.error!, /blocked/);
    assert.deepEqual(seen, ["https://cdn.s.example/robots.txt"], "the feed is never requested");
  }
  const named = await readGoogleShoppingFeed(url, "https://s.example", "USD", { userAgent: "FeedBot/1.0", now: NOW, fetchImpl: fakeFetch({ "https://cdn.s.example/robots.txt": { status: 200, body: "User-agent: feedbot\nDisallow: /\n" }, [url]: { status: 200, body } }) });
  assert.equal(named.ok, false);
  assert.match(named.error!, /disallows/);
  const gone = await readGoogleShoppingFeed(url, "https://s.example", "USD", { userAgent: "FeedBot/1.0", now: NOW, fetchImpl: fakeFetch({ "https://cdn.s.example/robots.txt": { status: 410 }, [url]: { status: 200, body } }) });
  assert.equal(gone.ok, true, "a robots.txt that is gone allows");
});

test("read: one item in another currency fails the whole read; a feed past the size cap is not parsed", async () => {
  const url = "https://cdn.s.example/feed.xml";
  const mixed = rss(`<item><title>A</title><link>https://s.example/a</link><g:price>5.00 USD</g:price></item><item><title>B</title><link>https://s.example/b</link><g:price>5.00 EUR</g:price></item>`);
  const r = await readGoogleShoppingFeed(url, "https://s.example", "USD", { userAgent: "FeedBot/1.0", now: NOW, fetchImpl: fakeFetch({ [url]: { status: 200, body: mixed } }) });
  assert.equal(r.ok, false);
  assert.equal(r.items.length, 0);
  // 26 MB with no Content-Length: the download stops at the cap.
  const chunk = new TextEncoder().encode("x".repeat(1024 * 1024));
  let sent = 0;
  const endless = (async (input: string | URL | Request) => {
    if (String(input).endsWith("/robots.txt")) return new Response("", { status: 404 });
    return new Response(new ReadableStream({ pull(c) { sent++ < 40 ? c.enqueue(chunk) : c.close(); } }), { status: 200 });
  }) as typeof fetch;
  const big = await readGoogleShoppingFeed(url, "https://s.example", "USD", { userAgent: "FeedBot/1.0", now: NOW, fetchImpl: endless });
  assert.equal(big.ok, false);
  assert.match(big.error!, /over 25 MB/);
  assert.ok(sent < 30, "stopped reading at the cap");
});
