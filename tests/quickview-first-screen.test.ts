// The quick view's first screen (owner, 2026-12-20: it must show other stores, never only eBay and TCGplayer above a fold). Measured on
// phones, a tablet and computers in DECISIONS.md, 2026-12-22; what those measurements rest on is pinned here.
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

test("below lg the price rows come first: the eBay strip, the Compare button, Amazon's picks and the history all follow them", () => {
  const order = (mark: string) => {
    const at = qv.indexOf(mark);
    assert.ok(at > 0, mark);
    return Number(/order-(\d)[^]*$/.exec(qv.slice(0, at).split("<div className=").pop() ?? "")?.[1]);
  };
  assert.match(qv, /<div className="order-1 flex shrink-0 flex-col[^"]*">/, "the cheapest price and the rows");
  assert.ok(qv.indexOf("{cheapest && (") > qv.indexOf('className="order-1') && qv.indexOf("<OfferRowsWithEbay") > qv.indexOf("{cheapest && ("));
  assert.equal(order("<MiniSealedAds"), 2);
  assert.equal(order("<CompareButton"), 2);
  assert.match(qv, /variant="quickview" className="order-3 /);
  assert.equal(order("<PriceHistoryTwoLine"), 3);
});

test("from lg the eBay strip is in the photo's column, never above the rows", () => {
  const left = qv.slice(qv.indexOf('<div className="contents lg:block'), qv.indexOf('<div className="contents lg:flex'));
  assert.match(left, /<MiniSealedAds/);
  assert.doesNotMatch(left, /<OfferRowsWithEbay/);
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
