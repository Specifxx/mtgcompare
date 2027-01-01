// The eBay row of a product's price table (lib/ebay-offer-row.ts, components/OfferTable.tsx, EbayStrip.tsx OfferRowsWithEbay): the
// owner's call (2026-10-11) that eBay is one of the websites compared, so its cheapest listing of the product is a row of the store
// table, ranked by price, tinted, labelled "Ad", with eBay's blue button; and (a later call the same day) when it is cheaper than every
// store you can buy from it is the best price: its badge, and the product page's best-price card (BestPriceCard.tsx). Never counted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EBAY_CAMPAIGN_ID, PLACEMENTS, REL_SPONSORED } from "../src/lib/affiliate";
import type { OfferView } from "../src/lib/data";
import type { AcceptedItem } from "../src/lib/ebay-context";
import { displayPacksFromCards, EBAY_CAN_BE_BEST, FULL_ROWS, deliveredTotalCents, ebayFloorFor, ebayMayBeBest, ebayRowNote, listingCents, listingDeliveredCents, pickListing, rowPacks, statedPacks, wrongPackCount } from "../src/lib/ebay-offer-row";
import { OfferTable, offerRowsData } from "../src/components/OfferTable";
import { PIN_OUTLINE, StoreRow } from "../src/components/OfferRows";
import { BestPriceCard, EbayTotalTop, TotalStoreTop, type BestPriceCardProps } from "../src/components/BestPriceCard";

(globalThis as unknown as { React: typeof React }).React = React;

function render(el: React.ReactElement): string {
  const err = console.error;
  console.error = () => {};
  try {
    return renderToStaticMarkup(el);
  } finally {
    console.error = err;
  }
}

const item = (value: string, currency = "USD", id = value) => ({ id, price: { value, currency } });

test("the listing shown: the lowest-priced of the product's own feed, never one under the store-price floor", () => {
  assert.equal(pickListing([item("59.99"), item("54.50"), item("61")], null)?.id, "54.50");
  // 40% of a US$60 cheapest store price is US$24: a US$9.99 listing is a part or a single card
  assert.equal(pickListing([item("9.99"), item("57.00"), item("58")], { value: 24, currency: "USD" })?.id, "57.00");
  // the floor is in the stores' currency: a feed in another currency is not floored (NZ, SG are never given one)
  assert.equal(pickListing([item("9.99", "AUD")], { value: 24, currency: "USD" })?.id, "9.99");
  assert.equal(pickListing([item("0"), item("abc"), item("-3")], null), null, "no price, no row");
  assert.equal(pickListing([], null), null);
  assert.equal(pickListing([item("50", "USD", "a"), item("50", "USD", "b")], null)?.id, "a", "a tie keeps the feed's order");
  assert.equal(listingCents("54.5"), 5450);
  assert.equal(listingCents("0.005"), 1);
  assert.equal(listingCents("x"), null);
});

test("a listing stating another pack count than the product's is not the product (the cheapest would otherwise rank above every store)", () => {
  // a 24-pack display listed beside the 36-pack box sells at about two-thirds of its price
  assert.deepEqual(statedPacks("Magic The Gathering Duskmourn Draft Booster Box 24 Packs English"), [24]);
  assert.equal(wrongPackCount("Magic The Gathering Duskmourn Draft Booster Box 24 Packs English", 36), true);
  assert.equal(wrongPackCount("MTG Duskmourn Draft Booster Box 36 Packs Sealed", 36), false);
  assert.equal(wrongPackCount("MTG Bloomburrow 18er Play Booster Display", 30), true);
  assert.equal(wrongPackCount("Bloomburrow Play Booster Box 30-Pack (2 x 15)", 30), false, "any stated count that is the product's will do");
  assert.equal(wrongPackCount("MTG Aetherdrift Bundle 9 Play Boosters", 9), false);
  assert.equal(wrongPackCount("MTG Tarkir Dragonstorm Collector Booster Box (12 Packs)", 12), false);
  assert.equal(wrongPackCount("MTG Tarkir Dragonstorm Collector Booster Box 2 x Booster Packs", 12), true);
  assert.equal(wrongPackCount("MTG Bloomburrow Play Booster Box Sealed", 30), false, "no count stated: no opinion");
  assert.equal(wrongPackCount("Some Commander Deck 2 Collector Booster Packs", null), false, "no count known (decks, collections): no opinion");
  assert.deepEqual(statedPacks("MTG Final Fantasy Sealed Play Booster Box pack of 30 boosters"), [30]);
  // a card count is never read for Magic (14, 15 or 12 cards a pack)
  assert.deepEqual(displayPacksFromCards("MTG Final Fantasy Play Booster Box 420 Cards English"), []);
  assert.equal(wrongPackCount("MTG Final Fantasy Play Booster Box 420 Cards English", 36), false);
  assert.deepEqual(statedPacks("Bundle 9 Play Boosters 30 Basic Lands 1 Spindown Die"), [9], "lands and dice are not packs");
  assert.deepEqual(statedPacks("MTG 2024 Play Booster Box Sealed"), [], "a year is not a count");
  // a product of several units: its listings state one unit's packs, so the row does not check them
  assert.equal(rowPacks("play-booster-box-case", 180), null);
  assert.equal(rowPacks("collector-booster-box-case", 48), null);
  assert.equal(rowPacks("bundle-case", null), null);
  assert.equal(rowPacks("commander-deck-set", 4), null);
  assert.equal(rowPacks("play-booster-box", 30), 30);
  assert.equal(rowPacks(undefined, 36), null);
  const feed = [
    { title: "Duskmourn Draft Booster Box 24 Packs", price: { value: "152.11", currency: "GBP" } },
    { title: "Duskmourn Draft Booster Box Factory Sealed", price: { value: "270.00", currency: "GBP" } },
  ];
  assert.equal(pickListing(feed, null, 36)?.price.value, "270.00");
  assert.equal(pickListing(feed, null)?.price.value, "152.11", "without a pack count the check does nothing");
});

const NOW = Date.now();
const offer = (store: string, priceCents: number, inStock = true, extra: Partial<OfferView> = {}): OfferView => ({
  store,
  storeName: store.toUpperCase(),
  storeHost: `${store}.example`,
  title: `${store} title`,
  url: `https://${store}.example/p`,
  priceCents,
  inStock,
  lastSeen: new Date(NOW - 3_600_000).toISOString(),
  marketplace: false,
  ...extra,
});

test("the server table: the eBay row FIRST as a search (labelled Ad, sponsored, eBay's blue, a store row's layout), then the stores cheapest first, the note under it", () => {
  const offers = [offer("alpha", 5000), offer("beta", 6000), offer("gamma", 4000, false)];
  const html = render(React.createElement(OfferTable, { offers, region: "us", preorder: false, ebay: { slug: "x-pbb", query: "Bloomburrow Play Booster Box", floor: null, packs: null } }));
  const rows = [...html.matchAll(/<li data-offer-row=""([^>]*)>/g)].map((m) => m[1]);
  assert.equal(rows.length, 4, "three stores and eBay");
  // eBay is the first row of the one table (owner, 2026-12-02: marketplaces always on top, no separate block).
  const e = 0;
  assert.match(rows[e], /data-ad="listings-offer-row"/, "eBay is the first row");
  assert.doesNotMatch(html, /data-marketplaces/, "no separate Marketplaces block");
  assert.ok(html.indexOf('data-ad="listings-offer-row"') < html.indexOf("alpha"), "above the stores");
  assert.match(rows[e], /data-state="search"/);
  assert.doesNotMatch(rows[e], /bg-ad|shadow-|or-hl/, "no sponsored tint: it blends in with the store rows");
  assert.equal(/class="([^"]*)"/.exec(rows[e])![1].replace(PIN_OUTLINE.ebay, "").trim(), /class="([^"]*)"/.exec(rows[1])![1].trim(), "the same grid as a store row");
  assert.ok(rows[e].includes(PIN_OUTLINE.ebay), "its green outline (owner, 2026-11-06)");
  const ebay = html.slice(html.indexOf('data-ad="listings-offer-row"'));
  const a = /<a ([^>]*)>([\s\S]*?)<\/a>/.exec(ebay)!;
  const href = /href="([^"]*)"/.exec(a[1])![1].replace(/&amp;/g, "&");
  const u = new URL(href);
  assert.equal(u.hostname, "www.ebay.com");
  assert.equal(u.searchParams.get("campid"), EBAY_CAMPAIGN_ID);
  assert.equal(u.searchParams.get("customid"), "mtg-us-listings-offer-row");
  assert.equal(u.searchParams.get("_nkw"), "MTG Bloomburrow Play Booster Box sealed");
  assert.equal(/rel="([^"]*)"/.exec(a[1])![1], REL_SPONSORED);
  assert.match(a[1], /class="btn-soft /, "the store rows' soft button: paid rows blend in (owner, 2026-12-05)");
  assert.match(ebay, /class="ad-pill">Ad</);
  assert.match(html, /Search Bloomburrow Play Booster Box on ebay\.com/);
  // no listing yet: the cheapest store is the best price (tint, badge, the one red button)
  // a plain store: the small neutral chip, not the marked row (owner, 2026-11-18, tests/best-tag.test.ts)
  assert.doesNotMatch(rows[0], /or-hl/, "alpha, the cheapest open store, first: no marked row");
  assert.match(html, />Best price</);
  assert.match(html, /<span class="or-tag">Best price<\/span>/);
  assert.match(html, /aria-label="Prices and stock change: also check eBay"/, "eBay's row is in the list, TCGplayer's is not");
  assert.doesNotMatch(html, /Best store price/, "nothing cheaper than the store yet");
  assert.match(html, /data-best="store"/);
  assert.ok(html.replace(/&#x27;/g, "'").includes(ebayRowNote("us").trim()), "the note under the table");
  assert.ok((PLACEMENTS as readonly string[]).includes("listings-offer-row"));
  assert.ok(!(PLACEMENTS as readonly string[]).includes("listings-price-rows"), "the old block above the table is gone");
});

test("pinned TCGplayer: first, above eBay and Amazon (owner, 2027-01-02), its own ink button; in the US its offer (the best price when cheapest), elsewhere US$ and never compared, else a search", () => {
  const tcgOffer = offer("tcgplayer", 4500, true, { storeName: "TCGplayer", storeHost: "tcgplayer.com", url: "https://www.tcgplayer.com/product/1", marketplace: true });
  const offers = [tcgOffer, offer("alpha", 5000), offer("beta", 6000)];
  const us = render(React.createElement(OfferTable, { offers, region: "us", preorder: false, ebay: { slug: "x", query: "X", floor: null, packs: null }, pinned: { productName: "X", tcgplayer: null } }));
  const rows = [...us.matchAll(/<li data-offer-row=""([^>]*)>/g)].map((m) => m[1]);
  assert.equal(rows.length, 5, "eBay, Check on Amazon, TCGplayer and two stores");
  // Owner, 2026-12-02: the marketplaces are the first rows of the one table: TCGplayer, eBay, Amazon (owner, 2027-01-02), then the stores.
  assert.match(rows[0], /data-row="tcgplayer"/, "TCGplayer is the first row");
  assert.match(rows[1], /data-ad="listings-offer-row"/, "eBay right under TCGplayer");
  assert.match(rows[2], /data-row="amazon"/, "Amazon right under eBay");
  assert.doesNotMatch(rows[0], /or-hl/, "a paid row is never marked: no tint (owner, 2026-12-05)");
  assert.match(us, /data-best="tcg"/);
  assert.doesNotMatch(us, /Best store price/, "no store badge when eBay or TCGplayer is cheaper (owner, 2026-11-13)");
  assert.equal([...us.matchAll(/class="btn-primary/g)].length, 1, "the cheapest store wears the filled button; eBay wears the ink ad button (Fiverr review F7, 2026-11-17)");
  assert.equal([...us.matchAll(/class="btn-soft/g)].length, 4, "eBay, TCGplayer, the Check on Amazon row and beta wear the stores' soft button: paid rows blend in (owner, 2026-12-05)");
  assert.equal([...us.matchAll(/class="btn-ad/g)].length, 0, "no coloured ad button on a paid row (owner, 2026-12-05)");
  assert.equal([...us.matchAll(/class="btn-tcg/g)].length, 0, "no blue TCGplayer button on a paid row (owner, 2026-12-05)");
  assert.match(us, /View deal <span aria-hidden="true">↗<\/span><span class="sr-only"> on TCGplayer<\/span>/, "a store row's label; only the colour differs");
  // the UK: the US$ offer, labelled, never the best price
  const uk = render(
    React.createElement(OfferTable, {
      offers: [offer("alpha", 5000)],
      region: "uk",
      preorder: false,
      ebay: { slug: "x", query: "X", floor: null, packs: null },
      pinned: { productName: "X", tcgplayer: { title: "X", url: "https://www.tcgplayer.com/product/1", priceCents: 100, inStock: true, lastSeen: new Date(NOW - 3_600_000).toISOString() } },
    }),
  );
  assert.match(uk, /US\$1\.00/);
  assert.match(uk, /US\$, ships from the US/);
  assert.match(uk, /data-best="store"/, "a US$ price is never compared with the stores' £");
  // no match: a TCGplayer search
  const none = render(React.createElement(OfferTable, { offers: [offer("alpha", 5000)], region: "uk", preorder: false, ebay: { slug: "x", query: "X", floor: null, packs: null }, pinned: { productName: "X", tcgplayer: null } }));
  assert.match(none, />Search <span aria-hidden="true">↗<\/span><span class="sr-only"> on TCGplayer/);
  assert.match(none, /tcgplayer\.com%2Fsearch%2Fmagic%2Fproduct/);
});

test("NZ and SG: the note says whose listings these are; no eBay row without `ebay`", () => {
  const offers = [offer("alpha", 5000)];
  const nz = render(React.createElement(OfferTable, { offers, region: "nz", preorder: false, ebay: { slug: "x", query: "X", floor: null, packs: null } }));
  assert.match(nz, /The eBay row uses eBay Australia/);
  assert.doesNotMatch(nz, /It is an eBay Australia listing/, "true whether the row is a listing or a search");
  const sg = render(React.createElement(OfferTable, { offers, region: "sg", preorder: false, ebay: { slug: "x", query: "X", floor: null, packs: null } }));
  assert.match(sg, /The eBay row uses eBay US \(the eBay Singapore buyers use\)/);
  assert.match(nz, /may have changed: eBay(&#x27;|')s page is final/, "the staleness caveat every eBay unit carries");
  assert.match(nz, /www\.ebay\.com\.au/);
  const plain = render(React.createElement(OfferTable, { offers, region: "us", preorder: false }));
  assert.doesNotMatch(plain, /listings-offer-row|ebay\.com|aria-label="eBay"/);
  assert.equal([...plain.matchAll(/<li data-offer-row/g)].length, 1);
});

test("the product page passes the eBay row to its table, and nothing else draws eBay rows; the row reads only the product's own feed", () => {
  const product = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(product, /<OfferTable\s[^>]*ebay=\{\{ slug: p\.slug, query: ebayQ, floor: ebayFloor, packs: rowPacks\(type\?\.key, packs\) \}\}/);
  assert.match(product, /const cheapestCents = best\?\.priceCents \?\?/, "the floor is the cheapest in-stock store's price");
  assert.doesNotMatch(product, /EbayPriceRows/);
  const strip = readFileSync(new URL("../src/components/EbayStrip.tsx", import.meta.url), "utf8");
  const src = strip.slice(strip.indexOf("export function useEbayPick"), strip.indexOf("export function OfferRowsWithEbay"));
  assert.match(strip.slice(strip.indexOf("export function OfferRowsWithEbay")), /useEbayPick\(/, "the row reads the shared pick");
  assert.match(src, /state\.a\.feed === "item"/, "only the product's own listings, never its type's");
  assert.match(src, /eager: true/, "fetched when the page runs, so the row is in place before the visitor reaches the table");
  assert.doesNotMatch(strip, /export function EbayPriceRows/);
});

const cardProps = (ebay: BestPriceCardProps["ebay"]): BestPriceCardProps => ({
  region: "us",
  market: "US",
  adjective: "US",
  preorder: false,
  store: { cents: 12990, where: "at TCGORA", marketplace: false, href: "https://tcgora.example/p", rel: "nofollow noopener", sponsored: false, retailer: "TCGORA (US)", button: "Go to TCGORA" },
  packs: 9,
  median: 15000,
  medianStores: 8,
  msrp: 4999,
  openStores: 8,
  storeCount: 21,
  tcgOpen: true,
  openCount: 9,
  highestOpenCents: 20999,
  ebay,
});

test("the best-price card's server HTML is the store's: eBay's top only an invisible, link-free placeholder holding its space", () => {
  const html = render(React.createElement(BestPriceCard, cardProps({ slug: "reality-fracture-bundle", floor: null, packs: 9 })));
  // the two stacked cells, in order: the store's (shown), then eBay's (invisible)
  const cells = html.split('class="col-start-1 row-start-1').slice(1);
  assert.equal(cells.length, 2);
  const [storeCell, ebayCell] = cells;
  assert.match(storeCell, /^ ?"/, "the store's cell carries no `invisible`");
  assert.doesNotMatch(storeCell.slice(0, storeCell.indexOf(">")), /aria-hidden/);
  assert.match(storeCell, /Lowest among 9 tracked shops/, "the low says it is among the shops we track, with their count");
  assert.match(storeCell, /\$129\.90/);
  assert.match(storeCell, /≈ \$14\.43 per pack/);
  assert.match(storeCell, /href="https:\/\/tcgora\.example\/p"/, "the store's button, in the shown cell");
  assert.match(storeCell, /13% below the median of 8 stores/);
  assert.match(ebayCell, /^ invisible" aria-hidden="true"/, "eBay's cell is invisible and hidden from screen readers");
  assert.match(ebayCell, /aria-label="eBay"/);
  assert.match(ebayCell, /class="ad-pill">Ad</);
  assert.doesNotMatch(ebayCell, /href=/, "no link at all before the listing arrives");
  assert.match(ebayCell, /flex-nowrap/, "eBay's badge line is one line, whatever the listing");
  // below the rule: the stores' facts, server-rendered, the same whichever top is shown
  const below = html.slice(html.indexOf("border-t border-line"));
  assert.match(below, /you save \$80\.09 by buying at the cheapest/);
  assert.match(below, /best store price 160% above MSRP/);
  // NZ/SG or a pre-order (no `ebay`): the store's card alone
  const plain = render(React.createElement(BestPriceCard, cardProps(null)));
  assert.doesNotMatch(plain, /aria-label="eBay"|invisible/);
  assert.match(plain, /\$129\.90/);
});

const totalProps = {
  store: { cents: 13499, where: "at Card Shop", marketplace: false, href: "https://cardshop.example/p", rel: "nofollow noopener", sponsored: false, retailer: "Card Shop (US)", button: "Go to Card Shop", checked: "2026-12-23T01:00:00.000Z" },
  shipCents: 0,
  shipText: "Free shipping",
  shipTitle: "Free shipping to three addresses",
  median: 16000,
  medianStores: 7,
};
/** The lines of a top as a reader sees them: one per block of text, "Ad" and the button's own words left out. */
const topLines = (html: string) => (html.match(/<div class="(?:truncate |tabular |mt-)[^"]*"[^>]*>/g) ?? []).length;

// 23 December 2026: on a computer the "Price" top, stacked under "Price + shipping" and only invisible, left an empty band of 50 to
// 164px under the button (all four pages measured), and the price and the shop a visitor read first changed once the page ran.
test("the best-price card draws the default ranking from the server on, and the other one takes no room", () => {
  const html = render(React.createElement(BestPriceCard, { ...cardProps({ slug: "reality-fracture-bundle", floor: null, packs: 9 }), total: totalProps }));
  const at = (k: string) => html.slice(html.indexOf(`data-best-top="${k}"`));
  const [price, total] = [at("price"), at("total")];
  assert.match(price, /^data-best-top="price" class="hidden" aria-hidden="true">/, "in the HTML, not drawn, no room kept");
  assert.match(price, /Lowest among 9 tracked shops/);
  assert.match(price, /\$129\.90 <span[^>]*>before shipping</, "an item price says so beside the figure");
  assert.match(total, /^data-best-top="total">/, "shown from the first paint");
  assert.match(total, /\$134\.99/);
  assert.match(total, /href="https:\/\/cardshop\.example\/p"/);
  assert.match(total, /16% below the median delivered price of 7 stores/);
  assert.match(total, /data-median-basis="delivered"/, "the median under it is on the same basis from the start");
  assert.doesNotMatch(html.slice(html.indexOf('data-best-top="total"')), /invisible/, "nothing invisible holds height in the shown ranking");
});

test("under 'Price + shipping' eBay's top is line for line the store's it replaces, on delivered figures", () => {
  const item = { id: "1", title: "Sealed box", href: "https://www.ebay.com/itm/1", price: { value: "118.00", currency: "USD" }, ship: { value: "10.00", currency: "USD" }, condition: "NEW" } as unknown as AcceptedItem;
  const props = cardProps({ slug: "reality-fracture-bundle", floor: null, packs: 9 });
  const store = render(React.createElement(TotalStoreTop, { ...props, total: totalProps }));
  const ebay = render(React.createElement(EbayTotalTop, { ...props, total: totalProps, item, cents: 11800, deliveredCents: 12800, age: "2 h ago" }));
  assert.match(store, /at Card Shop/);
  assert.match(ebay, /\$128</, "the listing with its postage");
  assert.match(ebay, /≈ \$14\.22 per pack incl\. shipping/);
  assert.match(ebay, /· vs \$134\.99 at Card Shop/, "beside the cheapest store's delivered total");
  assert.match(ebay, /20% below the median delivered price of 7 stores/);
  assert.match(ebay, /136% over MSRP/, "an MSRP is an item price: against the listing without its postage");
  assert.equal(topLines(ebay), topLines(store), "the same lines, so what is under it does not move");
});

test("the product page gives the buy bar the same eBay pick as the table (same floor and pack count), and none where prices are not comparable", () => {
  const product = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(product, /const ebayPick = ebayBest \? \{ slug: p\.slug, floor: ebayFloor, packs: rowPacks\(type\?\.key, packs\) \} : null;/);
  assert.match(product, /const ebayComparable = marketplaceOf\(r\.region\)\.currency === r\.currency;/);
  assert.match(product, /const ebayBest = ebayComparable && !pre;/, "never on a pre-order");
  assert.match(product, /pinned=\{\{ productName: p\.name, tcgplayer, amazon: amazonLiveFor\(p\.slug, r\.region\), noAmazon: [^}]*\}\}/, "TCGplayer pinned under eBay in the table, Amazon with this build's price");
  const strip = readFileSync(new URL("../src/components/EbayStrip.tsx", import.meta.url), "utf8");
  assert.match(strip, /const bestable = item != null && cents != null && !conditionLabel\(item\.condition\) && !stale;/, "only a new, fresh listing can be the best price; the median floor no longer vetoes it (owner, 2026-12-02)");
  assert.match(strip, /if \(EBAY_CAN_BE_BEST && allowGiven && bestable && deliveredCents != null && deliveredCents < low\) top = "ebay";/, "the table's badge: delivered totals, in the ranking the visitor is looking at");
  assert.equal(EBAY_CAN_BE_BEST, true, "an eBay listing carries Best price when it is a new listing cheaper than every store (owner, 2026-11-18)");
  assert.ok((PLACEMENTS as readonly string[]).includes("listings-best-price"));
  const card = readFileSync(new URL("../src/components/BestPriceCard.tsx", import.meta.url), "utf8");
  assert.match(card, /useEbayPick\(/, "the table's pick, not a second rule");
  assert.match(card, /const cheaper = EBAY_CAN_BE_BEST && bestable && item != null && deliveredCents != null && deliveredCents < storeDelivered;/, "only a new listing strictly cheaper delivered than the cheapest in-stock store");
  // the note under the table: the best-price clause only where listings are compared
  assert.match(ebayRowNote("us"), /when it is a new listing cheaper than every store, it is the best price/);
  assert.doesNotMatch(ebayRowNote("nz"), /best price/);
  assert.match(ebayRowNote("sg"), /never compared with the stores'/);
});

test("the listing shown is the cheapest delivered: item plus the postage eBay states (visitor feedback 2026-10-31)", () => {
  const cheapItemDearPost = { id: "a", price: { value: "100.00", currency: "AUD" }, ship: { value: "30.00", currency: "AUD" } };
  const dearerFreePost = { id: "b", price: { value: "110.00", currency: "AUD" }, ship: { free: true } };
  assert.equal(pickListing([cheapItemDearPost, dearerFreePost], null)?.id, "b");
  assert.equal(pickListing([cheapItemDearPost, { ...dearerFreePost, price: { value: "131.00", currency: "AUD" } }], null)?.id, "a");
});

// Visitor feedback 2026-11-07: an eBay listing far under the stores' median is still shown, never the best price.
test("an eBay listing more than 25% under the stores' median is never the best price", () => {
  const f = ebayFloorFor(75000, "USD", 74995, 4);
  assert.equal(f?.bestMinCents, 56246);
  assert.equal(ebayMayBeBest(47500, f), false);
  assert.equal(ebayMayBeBest(59899, f), true);
  assert.equal(ebayFloorFor(75000, "USD", 74995, 1)?.bestMinCents, undefined);
  assert.equal(ebayMayBeBest(100, ebayFloorFor(75000, "USD", null, 0)), true);
});

// 2026-12-22, the prices the wrong first rows asked: a box or a shop's display on one pack's page, a dear product far under every store.
test("the price band: a dear product's listing must reach 70% of the cheapest store or TCGplayer; none may ask over three times both", () => {
  const at = (value: string) => ({ id: value, title: "", price: { value, currency: "USD" } });
  const shown = (value: string, ...floor: Parameters<typeof ebayFloorFor>) => pickListing([at(value)], ebayFloorFor(...floor))?.id ?? null;
  // Star Trek Collector Booster Box: 27 stores from 599.00, TCGplayer 589.87
  assert.equal(shown("400.00", 59900, "USD", 65000, 27, 58987), null);
  assert.equal(shown("424.70", 59900, "USD", 65000, 27, 58987), "424.70", "71% of the cheapest store: a real discount");
  assert.equal(shown("400.00", 59900, "USD", 65000, 27), "400.00", "no TCGplayer price to agree with the stores: 60%");
  assert.equal(shown("55.00", 8999, "USD", 9500, 12, 9000), "55.00", "under 100 the bar stays at 60%");
  // March of the Machine Set Booster Pack: 8 stores from 9.86, TCGplayer 10.47; the listing was the box
  assert.equal(shown("275.00", 986, "USD", 1100, 8, 1047), null);
  assert.equal(shown("28.00", 986, "USD", 1100, 8, 1047), "28.00", "dear, but the product");
  assert.equal(shown("250.00", 3425, "USD", null, 1, 8551), "250.00", "three times the HIGHER of the two");
  // no store in stock and no TCGplayer price: a last price is a weak yardstick, so ten times
  assert.equal(shown("100.00", 795, "USD", null, 0), null);
  assert.equal(shown("60.00", 795, "USD", null, 0), "60.00");
  // another currency than the stores': no opinion
  assert.equal(pickListing([at("900.00")], ebayFloorFor(986, "GBP", 1100, 8, 1047))?.id, "900.00");
});

// 2026-12-22: a US$200 "Destined Rivals Booster Box" led the eBay row while the cheapest of 62 stores asked US$359.99.
test("with three or more stores in stock, an eBay listing under 60% of the cheapest store price is not shown; the next one up is", () => {
  const box = (value: string) => ({ id: value, title: "Pokemon Destined Rivals Booster Box Sealed English SV10", price: { value, currency: "USD" } });
  const feed = [box("200.00"), box("330.00"), box("359.99")];
  assert.equal(pickListing(feed, ebayFloorFor(35999, "USD", 40000, 62), 36)?.id, "330.00");
  assert.equal(pickListing([box("200.00")], ebayFloorFor(35999, "USD", 40000, 3), 36), null, "nothing believable: the row is an eBay search");
  assert.equal(pickListing(feed, ebayFloorFor(35999, "USD", 40000, 2), 36)?.id, "200.00", "one or two stores are a weaker reference: 40%");
  assert.equal(pickListing([box("216.00")], ebayFloorFor(35999, "USD", 40000, 62), 36)?.id, "216.00", "a real discount just over the bar stays");
});

test("page weight (site review X1 2026-11-10; folded 2026-12-09): a long table's server HTML holds the cheapest ten stores; past FULL_ROWS a row is lean in the data and the markup", () => {
  const offers = Array.from({ length: FULL_ROWS + 5 }, (_, i) => offer(`store${i}`, 5000 + i * 100, i % 3 !== 2));
  const html = render(React.createElement(OfferTable, { offers, region: "us", preorder: false, ebay: { slug: "x-etb", query: "X Elite Trainer Box", floor: null, packs: null } }));
  assert.equal(html.match(/<li data-offer-row=""/g)?.length, 11, "the eBay row and ten stores, not 26 rows");
  const has = (o: OfferView) => html.includes(o.url.replace(/&/g, "&amp;")) || html.includes(encodeURIComponent(o.url));
  for (const o of offers.filter((o) => o.inStock).slice(0, 10)) assert.ok(has(o), `${o.store}'s link is in the HTML`);
  assert.ok(!has(offers[FULL_ROWS + 4]), "a dear store waits behind Show all");
  assert.doesNotMatch(html, /style="/, "no inline styles in the table (StoreVote, StockPill and Flag are classes)");
  // the rows past FULL_ROWS (drawn after "Show all") stay lean: data without title or cart, markup with store, stock, price, button
  const { rows } = offerRowsData({ offers, region: "us" });
  // full: the first FULL_ROWS by price AND by price + shipping (open first), so the open rows past FULL_ROWS by price stay full
  assert.ok(rows.filter((r) => r.lean).length >= 1);
  assert.ok(rows.filter((r) => r.lean).every((r) => !r.open), "only sold-out rows past FULL_ROWS are lean here");
  const lean = render(React.createElement("ul", null, React.createElement(StoreRow, { d: rows.find((r) => r.lean)!, preorder: false })));
  assert.match(lean, /data-lean=""/);
  assert.doesNotMatch(lean, /data-store-vote|ce-cart-add|shipping|pack/, "a lean row: store, stock, price, button");
});

// Owner, 2026-12-02: the best price is decided on delivered totals, in the ranking the visitor is looking at.
test("delivered totals: an eBay listing's delivered total is its item price plus the postage eBay states; a store's is its price plus its cheapest measured shipping", () => {
  const freeShip = { id: "a", price: { value: "100.00", currency: "AUD" }, ship: { free: true } };
  const paidShip = { id: "b", price: { value: "100.00", currency: "AUD" }, ship: { value: "12.50", currency: "AUD" } };
  const noShip = { id: "c", price: { value: "100.00", currency: "AUD" } };
  assert.equal(listingDeliveredCents(freeShip), 10000);
  assert.equal(listingDeliveredCents(paidShip), 11250);
  assert.equal(listingDeliveredCents(noShip), 10000, "no postage stated: the item price, not a guess");
  // the table's ranking: "Price" compares item prices, "Price + shipping" (the default) the delivered totals
  assert.equal(deliveredTotalCents(10000, 1250, "price"), 10000);
  assert.equal(deliveredTotalCents(10000, 1250, "total"), 11250);
  assert.equal(deliveredTotalCents(10000, null, "total"), 10000, "no measured shipping: the item price");
  // the DexCompare case, 2026-12-02: eBay $178.88 free shipping beats a $179.99 store
  assert.ok((listingDeliveredCents({ price: { value: "178.88", currency: "USD" }, ship: { free: true } }) ?? Infinity) < deliveredTotalCents(17999, null, "total"));
});

// Owner, 2026-12-02: the median floor (ebayMayBeBest: 75% of the stores' median) no longer vetoes the best price. pickListing
// already rejects wrong pack counts and sub-40% listings, so a genuinely cheapest listing counts even far under the median.
// ebayMayBeBest stays for "% below median" claims and the mini-tile filter; useEbayPick's bestable must not call it.
test("the best price has no median veto: a listing far under the stores' median can still be the best price", () => {
  const strip = readFileSync(new URL("../src/components/EbayStrip.tsx", import.meta.url), "utf8");
  const pick = strip.slice(strip.indexOf("export function useEbayPick"), strip.indexOf("export function OfferRowsWithEbay"));
  const bestableLine = pick.match(/const bestable = [^;]+;/)?.[0] ?? "";
  assert.doesNotMatch(bestableLine, /ebayMayBeBest/, "bestable no longer consults the median floor");
  assert.match(pick, /!stale/, "a stale listing is never the best price");
  assert.match(pick, /deliveredCents/, "the pick carries the delivered total the table and the card compare on");
  // the floor still exists for claims: a US$475 listing against a US$750 median is 37% below it
  const f = ebayFloorFor(75000, "USD", 74995, 4);
  assert.equal(ebayMayBeBest(47500, f), false);
});

// Owner, 2026-12-02: a stale TCGplayer offer still renders priced, with its last-checked time, and never as the best price.
test("a stale TCGplayer offer renders priced with its last-checked time, never the best price", () => {
  const staleTcg = offer("tcgplayer", 12999, true, { marketplace: true, lastSeen: new Date(NOW - 100 * 3600_000).toISOString(), storeHost: "tcgplayer.com" });
  const { rows, tcg } = offerRowsData({ offers: [staleTcg, offer("storea", 13999)], region: "us", pinned: { productName: "Test Booster Box", tcgplayer: null } });
  assert.ok(tcg, "the TCGplayer row exists");
  assert.equal(tcg.cents, 12999, "the last price is kept");
  assert.ok(tcg.price.length > 0 && tcg.price.includes("129.99"), "the price is shown, not struck or blank");
  assert.equal(tcg.open, false, "stale is not in stock");
  assert.equal(tcg.state, "unknown");
  assert.ok(tcg.ago.length > 0, "its last-checked time is shown");
  assert.equal(tcg.best, false, "a stale row is never the best price");
  assert.equal(rows.find((r) => r.key === "storea")?.best, true, "the cheapest open store is the best price");
});

// Owner, 2026-12-02: the quick-view ads are bigger — the mini tiles, the eBay row's price and its Best price badge.
test("the quick view's ad tiles copy Rift Compare's EbayAdCarouselLive look (owner, 2026-12-06): w-24 tiles, 3:4 photos, the header line; the eBay row's price is the store rows' price", () => {
  const strip = readFileSync(new URL("../src/components/EbayStrip.tsx", import.meta.url), "utf8");
  assert.match(strip, /const miniTile = \(large: boolean\) =>/, "one tile for both sizes");
  assert.match(strip, /w-28/, "Rift's compact tile, one step wider since 2026-12-22 so a four-figure price fits");
  assert.match(strip, /aspect-\[3\/4\]/, "Rift's 3:4 photo");
  assert.match(strip, /Ad · live listings on eBay/, "Rift's header line");
  assert.match(strip, /className="or-price">\{cents != null/, "the eBay row's price is the store rows' price, not a larger one (owner, 2026-12-05)");
  // The badge is the shared `.or-badge` (globals.css, 11px bold, px-2.5) since 2026-12-03, so it wraps beside the name instead of clipping.
  assert.match(strip, /className="or-badge">Best price/, "the Best price badge is the shared or-badge");
  assert.match(strip, /Last known price/, "a stale eBay row says so, instead of claiming to be in stock");
});
