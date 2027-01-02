import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compareRows, gapWords, namesIn, shelfGap, STAPLES, treatmentOf, type ComparePrinting } from "../src/lib/card-compare";
import { compareCard, compareDaily } from "../src/lib/card-compare-data";
import { readSets } from "../src/lib/cards";
import { cardsSitemap, CARDS_SITEMAP_ID } from "../src/lib/sitemap";

(globalThis as { React?: unknown }).React = React;

const DAY = Date.parse(readSets().generatedAt);
const print = (o: Partial<ComparePrinting>): ComparePrinting => ({ set: "a", setName: "A", s: "x-1", no: "1", id: 1, n: "X", p: [100, null, null], refs: {}, ...o });

test("a printing has one row a finish, lowest TCGplayer price first, each price under its own marketplace", () => {
  const rows = compareRows([
    print({ id: 1, p: [500, 900, null], refs: { ck: [700, null, "mtg/a/x"], cm: [300, 800, 77] } }),
    print({ id: 2, n: "X (Borderless) (Foil Etched)", p: [null, null, 200] }),
    print({ id: 3, p: [null, null, null], refs: { ck: [50, null, "mtg/a/y"] } }),
    print({ id: 4, p: [null, null, null] }),
  ]);
  assert.deepEqual(rows.map((r) => [r.id, r.f, r.tcg, r.ck, r.cm]), [[2, 2, 200, null, null], [1, 0, 500, 700, 300], [1, 1, 900, null, 800], [3, 0, null, 50, null]]);
  assert.equal(rows[0].treatment, "Borderless, Foil Etched");
  assert.equal(rows[2].ckPath, null, "no link to a shop that has no price for that finish");
  assert.equal(treatmentOf("Sol Ring (0057)"), "", "a number is not a treatment");
});

test("the shelf-price study: bands, quarters, and silence when there is too little", () => {
  const pairs = Array.from({ length: 101 }, (_, i) => [1000, 1000 + i * 10] as const);
  const [b, ...rest] = shelfGap([...pairs, [3000, 9000]]);
  assert.deepEqual([b.n, b.q1, b.median, b.q3], [101, 1.25, 1.5, 1.75]);
  assert.equal(rest.length, 0);
  assert.deepEqual([1.276, 0.97, 1.004].map(gapWords), ["28% above", "3% below", "the same"]);
});

test("a card is found by name, by a mistyped name and by its set code and number; a set is a set", () => {
  assert.equal(compareCard("sol ring", DAY).name, "Sol Ring");
  assert.ok(compareCard("Sol Ring", DAY).printings > 50);
  assert.equal(compareCard("sheolred the apocalypse", DAY).name, "Sheoldred, the Apocalypse");
  assert.equal(compareCard("fdn 101", DAY).name, "Cackling Prowler");
  const set = compareCard("bloomburrow", DAY);
  assert.equal(set.name, null);
  assert.equal(set.sets[0].slug, "bloomburrow");
  assert.equal(compareCard("zzzzqqq", DAY).name, null);
  assert.deepEqual(namesIn([{ n: "Sol Ring" }, { n: "Sol Ring (Foil)" }, { n: "Sol Talisman" }], "Sol Ring"), ["Sol Talisman"]);
});

test("every staple is a card we price, in more than one printing", () => {
  const { rows } = compareDaily(DAY);
  assert.deepEqual(STAPLES.filter((n) => !rows.some((r) => r.name === n)), []);
  for (const r of rows) assert.ok(r.printings > 1 && r.low.tcg! <= r.high, r.name);
});

test("the page: one indexable address, query pages noindex, prices unconverted, no shop called the cheapest", async () => {
  const mod = await import("../src/app/(site)/card-prices/compare/page");
  const meta = mod.generateMetadata({ searchParams: {} });
  assert.equal(meta.alternates?.canonical, "https://mtgcompare.app/card-prices/compare");
  assert.ok(!JSON.stringify(meta.robots ?? {}).includes('"index":false'));
  assert.deepEqual(mod.generateMetadata({ searchParams: { card: "sol ring" } }).robots, { index: false, follow: true });
  assert.ok(cardsSitemap(CARDS_SITEMAP_ID, [{ slug: "b", indexed: 1 }], () => [], null).some((u) => u.url.endsWith("/card-prices/compare")));
  for (const searchParams of [{}, { card: "Sol Ring" }, { card: "bloomburrow" }, { card: "<b>" }]) {
    const html = renderToStaticMarkup(mod.default({ searchParams }));
    assert.equal(html.match(/<h1/g)?.length, 1);
    assert.match(html, /data-title-ads/);
    assert.doesNotMatch(html, /cheapest (?:at|on) (?:TCGplayer|Card Kingdom|Cardmarket|eBay)/i);
    assert.doesNotMatch(html, /<b>”/, "the words typed are text");
  }
  const card = renderToStaticMarkup(mod.default({ searchParams: { card: "Sol Ring" } }));
  assert.ok(card.indexOf("All copies on TCGplayer") < card.indexOf("Check on eBay"), "TCGplayer first, eBay second");
  assert.match(card, />link<\/a>/);
});
