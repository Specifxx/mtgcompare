// The first line under a page's heading (lib/answer-lines.ts, components/AnswerLine.tsx; owner, 2026-12-22, AEO). Free ChatGPT answers
// from the title and about 200 characters from the heading on, so the price, the day and our name must stand there, and only real ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerLine } from "../src/components/AnswerLine";
import { askedFirst, movesAnswer, partsText, preorderAnswer, restockAnswer, setAnswer, type AnswerCard } from "../src/lib/answer-lines";
import { REGIONS } from "../src/lib/regions";

(globalThis as Record<string, unknown>).React = React; // the components' JSX, under tsx's classic runtime
const DAY = "2026-12-22T03:10:00Z";
const card = (productType: string, cents: number | null, stores: number, marketplaceOpen = false, name = `Test Set ${productType}`): AnswerCard => ({ name, productType, lowestPriceCents: cents, inStockStores: stores, marketplaceOpen });

test("a pre-order page opens with the cheapest Play and Collector booster box, each with its store", () => {
  const open = [
    { productType: "Play Booster Pack", cents: 499, store: "Pack Shop" },
    { productType: "Collector Booster Box", cents: 37500, store: "Card x Cards" },
    { productType: "Play Booster Box", cents: 12999, store: "Dearer Shop" },
    { productType: "Play Booster Box", cents: 11495, store: "Flipside Gaming" },
  ];
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.us, open, DAY)), "Cheapest Nauctis: The Sunken Realm pre-orders in the US on 22 Dec 2026: Play Booster Box $114.95 at Flipside Gaming, Collector Booster Box $375 at Card x Cards.");
  // One type open: one price. Nothing open: it says so, never a price.
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.sg, [{ productType: "Play Booster Box", cents: 20000, store: "Hideout" }], DAY)), "Cheapest Nauctis: The Sunken Realm pre-orders in Singapore on 22 Dec 2026: Play Booster Box S$200 at Hideout.");
  // A shop whose own name ends in a full stop ends the sentence with it.
  assert.match(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.sg, [{ productType: "Booster Box", cents: 30000, store: "Geek & Co." }], DAY)), / at Geek & Co\.$/);
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.nz, [], DAY)), "No New Zealand store we check was taking Nauctis: The Sunken Realm pre-orders on 22 Dec 2026.");
  // A check time we could not read is never guessed.
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.nz, [], null)), "No New Zealand store we check was taking Nauctis: The Sunken Realm pre-orders today.");
});

test("a set page opens with the cheapest of what people ask for, and a marketplace is never called a store", () => {
  const products = [card("Play Booster Pack", 499, 40), card("Collector Booster Box", 36999, 77), card("Play Booster Box", 10495, 124), card("Bundle", 4999, 30)];
  assert.equal(partsText(setAnswer("MTG Star Trek", REGIONS.us, products, false, DAY)), "Cheapest MTG Star Trek prices in the US on 22 Dec 2026: Play Booster Box $104.95 (124 stores), Collector Booster Box $369.99 (77 stores).");
  assert.match(partsText(setAnswer("MTG Nauctis: The Sunken Realm", REGIONS.us, [card("Play Booster Box", 11495, 1)], true, DAY)), /^Cheapest MTG Nauctis: The Sunken Realm pre-orders in the US .*Play Booster Box \$114\.95 \(1 store\)\.$/);
  assert.match(partsText(setAnswer("MTG Bloomburrow", REGIONS.us, [card("Bundle", 5000, 0, true)], false, DAY)), /Bundle \$50\.00 \(on TCGplayer\)\.$/);
  // Sold out: no price, though the card remembers its last one.
  assert.equal(partsText(setAnswer("MTG Dominaria", REGIONS.uk, [card("Draft Booster Box", 90000, 0)], false, DAY)), "Every MTG Dominaria product we track was sold out in the UK on 22 Dec 2026.");
});

test("back in stock opens with the newest return and how many came back", () => {
  const items = [{ card: card("Special Bundle", 12499, 1, false, "Star Trek - Beem Me Up Bundle"), day: "2026-12-21" }, { card: card("Bundle", 2499, 0, true), day: "2026-12-20" }];
  assert.equal(partsText(restockAnswer(REGIONS.us, items, 7, false)), "Newest restock in the US: Star Trek - Beem Me Up Bundle, $124.99 at 1 store, back on 21 Dec 2026. 2 products came back in the last 7 days.");
  assert.match(partsText(restockAnswer(REGIONS.us, items, 7, true)), /2\+ products came back/);
  assert.match(partsText(restockAnswer(REGIONS.us, items.slice(1), 7, false)), /\$24\.99 on TCGplayer, back on 20 Dec 2026\.$/);
  assert.equal(partsText(restockAnswer(REGIONS.sg, [], 7, false)), "Nothing came back into stock in Singapore in the last 7 days.");
});

test("price moves open with the biggest fall and the biggest rise, from and to", () => {
  const down = { name: "Final Fantasy Collector Booster Box", before: 150000, after: 79900, pct: -47 };
  const up = { name: "Streets of New Capenna Collector Booster Box", before: 24999, after: 29995, pct: 20 };
  assert.equal(partsText(movesAnswer(REGIONS.us, down, up, "2026-12-22")), "In the US, week to 22 Dec 2026. Biggest fall: Final Fantasy Collector Booster Box, $1,500 to $799 (−47%). Biggest rise: Streets of New Capenna Collector Booster Box, $249.99 to $299.95 (+20%).");
  assert.match(partsText(movesAnswer(REGIONS.us, null, up, "2026-12-22")), /^In the US, week to 22 Dec 2026\. Biggest rise: /);
  assert.deepEqual(movesAnswer(REGIONS.us, null, null, "2026-12-22"), []);
  // The Hot 100 is a chart of rises, so it says the rise first.
  assert.match(partsText(movesAnswer(REGIONS.us, down, up, "2026-12-22", "up")), /^In the US, week to 22 Dec 2026\. Biggest rise: .+\(\+\d+%\)\. Biggest fall: .+\(−\d+%\)\.$/);
  assert.match(partsText(movesAnswer(REGIONS.us, null, up, "2026-12-22", "up")), /^In the US, week to 22 Dec 2026\. Biggest rise: [^:]+\.$/);
});

test("what people ask for comes first, the cheapest of each type", () => {
  const rows = [{ productType: "Prerelease Kit", cents: 100 }, { productType: "Commander Deck", cents: 3000 }, { productType: "Collector Booster Box", cents: 36000 }, { productType: "Collector Booster Box", cents: 35000 }, { productType: "Play Booster Box", cents: 11000 }];
  assert.deepEqual(askedFirst(rows, 3).map((x) => [x.productType, x.cents]), [["Play Booster Box", 11000], ["Collector Booster Box", 35000], ["Commander Deck", 3000]]);
  assert.deepEqual(askedFirst([]), []);
});

test("the drawn line says who checked, how many stores and when, and nothing at all without an answer", () => {
  const draw = (p: Partial<Parameters<typeof AnswerLine>[0]>) => renderToStaticMarkup(React.createElement(AnswerLine, { parts: ["Cheapest box: ", { price: "$1.00" }, " on ", { date: "22 Dec 2026" }, "."], stores: 1313, adjective: "US", ...p }));
  const html = draw({ checked: new Date(DAY), tail: "Out 5 February 2027." });
  const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  assert.match(text, /^Cheapest box: \$1\.00 on 22 Dec 2026\. MTG Compare checked 1,313 US stores .+\. Out 5 February 2027\.$/);
  assert.match(html, /^<p [^>]*data-answer="">/);
  assert.match(html, /<strong [^>]*>\$1\.00<\/strong>/);
  assert.match(html, /<span data-checked-date="">22 Dec 2026<\/span>/);
  assert.match(draw({}).replace(/<[^>]+>/g, ""), /MTG Compare checks 1,313 US stores\.$/);
  assert.equal(draw({ parts: [] }), "");
});

test("the price, the day and our name stand in the 200 characters an assistant keeps", () => {
  const set = partsText(setAnswer("MTG Star Trek", REGIONS.us, [card("Play Booster Box", 10495, 124), card("Collector Booster Box", 36999, 77)], false, DAY));
  const pre = partsText(preorderAnswer("Marvel: Darkhold Destiny", REGIONS.us, [{ productType: "Play Booster Box", cents: 12799, store: "Kollect Korner" }, { productType: "Collector Booster Box", cents: 45500, store: "Mystery MTG" }], DAY));
  for (const line of [set, pre]) assert.ok(`${line} MTG Compare checked`.length <= 200, `${line.length}: ${line}`);
});

test("on every page the line is the first text after the heading", () => {
  const page = (p: string) => readFileSync(new URL(`../src/app/[region]/${p}/page.tsx`, import.meta.url), "utf8");
  for (const p of ["preorders/[set]", "sets/[set]", "back-in-stock", "price-moves", "hot-100"]) {
    const src = page(p);
    const after = src.slice(src.indexOf("</h1>") + 5);
    const line = after.indexOf("<AnswerLine");
    assert.ok(line > 0, `${p}: no answer line`);
    assert.doesNotMatch(after.slice(0, line), /<(p|h2|li|dl|details)\b/, `${p}: something is said before the answer`);
  }
  // The product and type pages draw their own line (their price links to the store's row); it names the site too.
  assert.match(page("p/[slug]"), /data-answer="">\s*\{pre \? "Cheapest pre-order price" : "Cheapest in-stock price"\} for \{heading\} in \{r\.inName\} \(checked by \{SITE_NAME\}/);
  assert.match(page("type/[type]"), /"in-stock"\} price \{SITE_NAME\} found in \{r\.inName\} is/);
});
