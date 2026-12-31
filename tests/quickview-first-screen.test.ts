// The quick view's order is the owner's (2026-12-28: the ad listings first, then the price history, then the price rows), after a week of the
// 22 December order with the ads under the rows, when paid clicks fell. Other stores still show in the rows. DECISIONS.md, 2026-12-28.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StoreRow, type StoreRowData } from "../src/components/OfferRows";

(globalThis as { React?: typeof React }).React = React; // the components' JSX is React.createElement under tsx

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const qv = read("src/components/QuickView.tsx");
const css = read("src/app/globals.css");

const left = qv.slice(qv.indexOf('<div className="contents lg:block'), qv.indexOf('<div className="contents lg:flex'));
const right = qv.slice(qv.indexOf('<div className="contents lg:flex'));

test("on the right: eBay's live listings, then the price history, then the price rows, and Amazon's picks after them", () => {
  const at = ["<MiniSealedAds", "<PriceHistoryTwoLine", "<OfferRowsWithEbay", "<AmazonAccessories"].map((m) => right.indexOf(m));
  assert.ok(at.every((n) => n > 0) && at.every((n, i) => i === 0 || n > at[i - 1]), at.join());
  assert.match(right, /most=\{8\}/);
  assert.doesNotMatch(left, /<MiniSealedAds|<OfferRowsWithEbay/);
});

test("on the left: the photo, the name, the cheapest price, then TCGplayer's listings", () => {
  const at = ["<h2", "<CheapestLine", "<QuickTcgListings", "<CompareButton"].map((m) => left.indexOf(m));
  assert.ok(at.every((n) => n > 0) && at.every((n, i) => i === 0 || n > at[i - 1]), at.join());
});

test("a phone keeps that order in one column", () => {
  const order = (mark: string) => Number([...qv.slice(0, qv.indexOf(mark)).matchAll(/order-(\d)/g)].pop()?.[1]);
  assert.equal(order("<MiniSealedAds"), 1);
  assert.match(left, /<QuickTcgListings[^>]*order-2/);
  assert.equal(order("<PriceHistoryTwoLine"), 3);
  assert.equal(order("<OfferRowsWithEbay"), 4);
  assert.equal(order("<CompareButton"), 5);
});

test("a listing block with nothing in it is not drawn, and this product's own TCGplayer listing leads", () => {
  const strip = read("src/components/EbayStrip.tsx");
  assert.match(strip.slice(strip.indexOf("export function QuickTcgListings")), /if \(!tiles\.length\) return null;/);
  assert.match(read("src/app/api/quick/[region]/[slug]/route.ts"), /offerStock\(tcgplayer\) === "open"[\s\S]*slug: p\.slug[\s\S]*\.\.\.caseFirst\.map/);
});

test("two columns only from lg: beside a 300px photo a tablet's rows had their buttons cut off at the edge", () => {
  assert.match(qv, /overflow-y-auto lg:grid lg:grid-cols-\[300px_1fr\]"/);
  assert.doesNotMatch(qv, /(?:sm|md):grid-cols-\[/);
  assert.match(css, /@media \(max-width: 1023\.98px\) \{\s*\.qv-head \{ display: grid;/, "the small photo beside the name, up to the same width");
});

test("a phone's sheet is as tall as the visible screen allows: vh there counts the space behind Safari's bars", () => {
  assert.match(qv, /qv-panel [^"]*max-h-\[calc\(100%-1\.5rem\)\][^"]*sm:max-h-\[92vh\]/);
});

const row = (d: Partial<StoreRowData>): string => {
  const base: StoreRowData = {
    key: "x",
    cents: 1000,
    open: true,
    state: "open",
    best: false,
    name: "X Cards",
    host: "x.example",
    title: "X Booster Box",
    marketplace: false,
    href: "https://x.example/products/x",
    rel: "nofollow",
    sponsored: false,
    retailer: "X Cards",
    price: "$10.00",
    perPack: null,
    lastSeen: "2026-12-22T10:00:00.000Z",
    ago: "1 hour ago",
    ship: null,
  };
  return renderToStaticMarkup(React.createElement(StoreRow, { d: { ...base, ...d }, preorder: false }));
};

test("a paid row says so on a phone, where its host line is not drawn: TCGplayer, Amazon and a shop that pays us alike", () => {
  const tcg = row({ name: "TCGplayer", kind: "tcgplayer", marketplace: true, sponsored: true });
  assert.match(tcg, /class="or-ad ad-pill sm:hidden">Ad</);
  assert.match(tcg, /affiliate link/, "a wide page's host line");
  assert.match(row({ sponsored: true }), /or-ad/);
  assert.doesNotMatch(row({}), /or-ad/, "a shop that pays nothing is no ad");
  assert.match(css, /\[role="dialog"\] \.or-row \.or-ad \{\s*display: inline-flex;/, "at every width in the quick view");
});

test("a paid row keeps its host line on a phone when the line says more: a US marketplace on another country's page", () => {
  assert.match(row({ kind: "tcgplayer", marketplace: true, sponsored: true, note: "US$, ships from the US" }), /data-note=""/);
  assert.match(css, /:not\(\[data-note\]\):not\(:has\(\.or-host \[data-store-code\]\)\) > \.or-host \{ display: none; \}/);
});

test("in a phone's quick view a marketplace says whose price it is beside its name, not on a line of its own", () => {
  const tcg = row({ name: "TCGplayer", kind: "tcgplayer", marketplace: true, sponsored: true, note: "many sellers, cheapest listing; 1 left at this price", noteShort: "many sellers" });
  assert.match(tcg, /<span class="or-nn">many sellers<\/span><\/div><div class="or-host"/);
  assert.match(tcg, /x\.example · many sellers, cheapest listing; 1 left at this price/, "the product page and wide screens keep the whole sentence");
  assert.doesNotMatch(row({}), /or-nn/);
  assert.match(css, /\.or-nn \{\s*@apply hidden /, "drawn nowhere else");
  assert.match(css, /\[role="dialog"\] \.or-row \.or-nn \{ display: inline; \}/);
  assert.match(css, /\[role="dialog"\] \.or-row:not\(\.or-lean\):has\(\.or-nn\) > \.or-host \{ display: none; \}/);
});

test("a phone's quick view has the product page's compact rows, the button beside the price", () => {
  assert.match(css, /\n  \.or-row:not\(\.or-lean\) > \.or-act \{ grid-area: 2 \/ 2 \/ 4 \/ 3;/);
  assert.doesNotMatch(css, /\.or-row:not\(\.or-lean\):not\(\[role="dialog"\] \.or-row\) \{/);
});
