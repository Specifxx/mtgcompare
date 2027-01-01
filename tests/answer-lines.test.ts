// The first line under a page's heading (lib/answer-lines.ts, components/AnswerLine.tsx; owner, 2026-12-22, AEO). Free ChatGPT answers
// from the title and about 200 characters from the heading on, so the price, the day and our name must stand there, and only real ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerLead, AnswerLine } from "../src/components/AnswerLine";
import {
  askedFirst,
  bestAnswer,
  boxValueAnswer,
  dealsAnswer,
  movesAnswer,
  nextSetAnswer,
  olderAnswer,
  packsAnswer,
  partsText,
  preorderAnswer,
  productAnswer,
  restockAnswer,
  setAnswer,
  wantedAnswer,
  type AnswerCard,
  type BestFact,
} from "../src/lib/answer-lines";
import { REGIONS } from "../src/lib/regions";

(globalThis as Record<string, unknown>).React = React; // the components' JSX, under tsx's classic runtime
const DAY = "2026-12-22T03:10:00Z";
const card = (productType: string, cents: number | null, stores: number, marketplaceOpen = false, name = `Test Set ${productType}`): AnswerCard => ({ name, productType, lowestPriceCents: cents, inStockStores: stores, marketplaceOpen });

test("a pre-order page opens with the cheapest Play and Collector booster box, each with its store", () => {
  const open = [
    { productType: "Play Booster Pack", cents: 499 },
    { productType: "Collector Booster Box", cents: 37500 },
    { productType: "Play Booster Box", cents: 12999 },
    { productType: "Play Booster Box", cents: 11495 },
  ];
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.us, open, DAY)), "Cheapest Nauctis: The Sunken Realm pre-orders in US stores on 22 Dec 2026: Play Booster Box $114.95, Collector Booster Box $375.");
  // One type open: one price. Nothing open: it says so, never a price.
  assert.equal(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.sg, [{ productType: "Play Booster Box", cents: 20000 }], DAY)), "Cheapest Nauctis: The Sunken Realm pre-orders in Singapore stores on 22 Dec 2026: Play Booster Box S$200.");
  // A shop whose own name ends in a full stop ends the sentence with it.
  assert.match(partsText(preorderAnswer("Nauctis: The Sunken Realm", REGIONS.sg, [{ productType: "Booster Box", cents: 30000 }], DAY)), / S\$300\.$/);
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

test("the home pages and All sealed open with the box most people want, at its cheapest store, on the day we read that price", () => {
  const box = { name: "Star Trek Play Booster Box", cents: 14999, seen: DAY };
  assert.equal(partsText(wantedAnswer(REGIONS.us, box)), "Cheapest Star Trek Play Booster Box in US stores on 22 Dec 2026: $149.99.");
  // "stores", never the whole country: a TCGplayer seller may ask less, and is not a store.
  assert.match(partsText(wantedAnswer(REGIONS.au, { ...box, cents: 29999 })), / in Australian stores on 22 Dec 2026: A\$299\.99\.$/);
  assert.match(partsText(wantedAnswer(REGIONS.sg, { ...box })), /: S\$[\d.]+\.$/);
  assert.deepEqual(wantedAnswer(REGIONS.sg, null), []);
});

test("a product page opens with its cheapest store, and with TCGplayer's price beside it when that is lower", () => {
  const facts = { heading: "MTG Star Trek Play Booster Box", pre: false, store: { name: "Flipside Gaming", cents: 11495, seen: DAY }, tcgplayer: null, open: 12, listed: 20 };
  const line = (extra: Partial<Parameters<typeof productAnswer>[1]> = {}, r = REGIONS.us) => partsText(productAnswer(r, { ...facts, ...extra }));
  const said = "Cheapest in-stock price for MTG Star Trek Play Booster Box in US stores (checked by MTG Compare 22 Dec 2026): $114.95";
  assert.equal(line(), `${said}, 12 of 20 US stores in stock.`);
  // "in US stores", never "in the US": the page's own table shows TCGplayer's row, and calls it the best price when it asks less.
  assert.equal(line({ tcgplayer: { cents: 9900, seen: DAY } }), `${said} ($99.00 on TCGplayer), 12 of 20 US stores in stock.`);
  assert.equal(line({ tcgplayer: { cents: 11495, seen: DAY } }), `${said}, 12 of 20 US stores in stock.`);
  assert.match(line({ pre: true, open: 1, listed: 1 }, REGIONS.uk), /^Cheapest pre-order price for .* in UK stores .*, 1 of 1 UK store taking pre-orders\.$/);
  // Only TCGplayer has it: its price, and that no store does. Nothing open: nothing, never a last price.
  assert.equal(line({ store: null, tcgplayer: { cents: 9900, seen: DAY }, open: 0 }), "MTG Star Trek Play Booster Box on TCGplayer (checked by MTG Compare 22 Dec 2026): $99.00. No US store we check has it in stock.");
  assert.match(line({ pre: true, store: null, tcgplayer: { cents: 9900, seen: DAY }, open: 0 }), /No US store we check is taking pre-orders\.$/);
  assert.deepEqual(productAnswer(REGIONS.us, { ...facts, store: null, open: 0 }), []);
});

test("a long name is left to the heading, so a product's price stays inside the 200 characters an index keeps", () => {
  const line = (heading: string, only = false) => partsText(productAnswer(REGIONS.us, { heading, pre: false, store: only ? null : { name: "Flipside Gaming", cents: 123495, seen: DAY }, tcgplayer: only ? { cents: 123495, seen: DAY } : null, open: 1, listed: 2 }));
  const long = "MTG Secret Lair Drop: Secret Lair x Dungeons & Dragons: Shadowheart's Devotion - Traditional Foil Edition";
  assert.equal(line(long), "Cheapest in-stock price in US stores (checked by MTG Compare 22 Dec 2026): $1,234.95, 1 of 2 US stores in stock.");
  assert.equal(line(long, true), "On TCGplayer (checked by MTG Compare 22 Dec 2026): $1,234.95. No US store we check has it in stock.");
  for (const heading of ["MTG Star Trek Play Booster Box", long, "x".repeat(50), "x".repeat(54), "x".repeat(55), "x".repeat(56), "x".repeat(70), "x".repeat(105)])
    for (const only of [false, true]) assert.match(`${heading} ${line(heading, only)}`.slice(0, 200), /\$1,234\.95/, `${heading.length} characters`);
});

test("a deals page opens with the two deals people want, each with its price and how far under the median it is", () => {
  const box = { name: "Star Trek Play Booster Box", cents: 14999, pct: 17 };
  const blister = { name: "Star Trek Bundle", cents: 1200, pct: 44 };
  assert.equal(partsText(dealsAnswer(REGIONS.us, [box, blister], DAY)), "Top deals in the US on 22 Dec 2026: Star Trek Play Booster Box $149.99 (17% under the store median), Star Trek Bundle $12.00 (44% under).");
  assert.equal(partsText(dealsAnswer(REGIONS.nz, [box], DAY)), "Top deal in New Zealand on 22 Dec 2026: Star Trek Play Booster Box NZ$149.99 (17% under the store median).");
  // No deal today: nothing, and the page keeps its own sentence.
  assert.deepEqual(dealsAnswer(REGIONS.sg, [], DAY), []);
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
  const pre = partsText(preorderAnswer("Marvel: Darkhold Destiny", REGIONS.us, [{ productType: "Play Booster Box", cents: 12799 }, { productType: "Collector Booster Box", cents: 45500 }], DAY));
  const home = `Every price. One look. ${partsText(wantedAnswer(REGIONS.us, { name: "Teenage Mutant Ninja Turtles Play Booster Box", cents: 10495, seen: DAY }))}`;
  for (const line of [set, pre, home]) assert.ok(`${line} MTG Compare checked`.length <= 200, `${line.length}: ${line}`);
});

test("the cheapest packs page opens with the price of one pack, and what buying it that way costs", () => {
  const box = card("Play Booster Box", 12599, 3, true, "Star Trek Play Booster Box");
  assert.equal(
    partsText(packsAnswer(REGIONS.us, { card: box, packs: 30, perPack: 420 }, DAY)),
    "Cheapest per pack in stock in the US on 22 Dec 2026: Star Trek Play Booster Box, $4.20 a pack ($125.99 for 30 packs, 3 stores and TCGplayer).",
  );
  // With the cheapest box known, the box leads: it is what people search for (2027-01-01).
  const cheap = card("Play Booster Box", 9899, 129, false, "Marvel Super Heroes Play Booster Box");
  assert.equal(
    partsText(packsAnswer(REGIONS.us, { card: box, packs: 36, perPack: 320 }, DAY, { card: cheap, packs: 30 })),
    "Cheapest MTG booster box in stock in the US on 22 Dec 2026: Marvel Super Heroes Play Booster Box, $98.99 (30 packs, 129 stores). Cheapest per pack: Star Trek Play Booster Box, $3.20 a pack.",
  );
  assert.match(partsText(packsAnswer(REGIONS.us, { card: cheap, packs: 30, perPack: 330 }, DAY, { card: cheap, packs: 30 })), /\$98\.99 \(\$3\.30 a pack, the cheapest per pack too; 129 stores\)\.$/);
  assert.match(partsText(packsAnswer(REGIONS.uk, { card: card("Play Booster Pack", 399, 5, false, "Star Trek Play Booster Pack"), packs: 1, perPack: 399 }, DAY)), /: Star Trek Play Booster Pack, £3\.99 a pack \(5 stores\)\.$/);
  assert.deepEqual(packsAnswer(REGIONS.sg, null, DAY), []);
  assert.deepEqual(packsAnswer(REGIONS.sg, { card: card("Bundle", 4999, 0), packs: 9, perPack: 555 }, DAY), [], "sold out is not an answer");
});

test("the release calendar opens with the next set, its day and its cheapest pre-orders", () => {
  const next = { name: "Nauctis", releaseDate: "2027-02-05" };
  assert.equal(
    partsText(nextSetAnswer(REGIONS.us, next, [card("Collector Booster Box", 27999, 9), card("Play Booster Box", 13997, 12), card("Bundle", 4999, 0)], DAY)),
    "Next Magic set: Nauctis, out 5 Feb 2027. Cheapest pre-orders in the US on 22 Dec 2026: Play Booster Box $139.97 (12 stores), Collector Booster Box $279.99 (9 stores).",
  );
  assert.equal(partsText(nextSetAnswer(REGIONS.sg, next, [], DAY)), "Next Magic set: Nauctis, out 5 Feb 2027.");
  assert.deepEqual(nextSetAnswer(REGIONS.us, null, [], DAY), []);
});

test("older sets open with two that most stores still have; the box value page with the best box, in US dollars everywhere", () => {
  const items = [card("Bundle", 4999, 5, true, "Bloomburrow Bundle"), card("Play Booster Box", 16500, 4, false, "Duskmourn Play Booster Box"), card("Set Booster Box", 40000, 2)];
  assert.equal(
    partsText(olderAnswer(REGIONS.us, items, DAY)),
    "Older sets most US stores still have on 22 Dec 2026: Bloomburrow Bundle $49.99 (5 stores and TCGplayer), Duskmourn Play Booster Box $165 (4 stores).",
  );
  assert.deepEqual(olderAnswer(REGIONS.sg, [], DAY), []);
  assert.equal(
    partsText(boxValueAnswer({ name: "Star Trek Play Booster Box", ev: 14320, price: 12599 }, DAY)),
    "Best on 22 Dec 2026: Star Trek Play Booster Box, with US$143 of cards in an average box and the cheapest US box at US$126 (114% back).",
  );
  assert.deepEqual(boxValueAnswer(null, DAY), []);
});

test("the list pages an assistant's index reads daily open with their answer: compare, per pack, box value, releases, older sets (2026-12-22)", () => {
  for (const p of ["compare-magic-sealed-prices", "cheapest-packs", "box-value", "releases", "out-of-print"]) {
    const src = readFileSync(new URL(`../src/app/[region]/${p}/page.tsx`, import.meta.url), "utf8");
    assert.match(src.slice(src.indexOf("</h1>") + 5), /^\s*<p className="page-lead mt-3" data-answer="">\s*<AnswerLead parts=\{line\} \/>/, `${p}: something is said before the answer`);
  }
  assert.equal(renderToStaticMarkup(React.createElement(AnswerLead, { parts: ["From ", { price: "$1.00" }, "."] })), 'From <strong class="font-semibold tabular-nums text-ink">$1.00</strong>. ');
  assert.equal(renderToStaticMarkup(React.createElement(AnswerLead, { parts: [] })), "");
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
  // The product page writes its line in the page itself, right after its heading; the type page draws its own (its price links to the product).
  assert.match(page("p/[slug]"), /<h1 [^>]*>\{heading\}<\/h1>\s*<\/div>\s*\{\/\*[\s\S]*?\*\/\}\s*\{answer\.length > 0 && \(\s*<p className="[^"]*" data-answer="">\s*<AnswerParts parts=\{answer\} \/>/);
  assert.match(page("type/[type]"), /"in-stock"\} price \{SITE_NAME\} found in \{r\.inName\}\s*\{checked && \(\s*<>\s*\{" "\}\s*on <span data-checked-date="">\{dayMonthYear\(checked\)\}<\/span>/);
});

test("a guide's and a post's opening stands between its heading and its byline (2026-12-26)", () => {
  for (const p of ["[region]/guides/[slug]", "(site)/guides/[slug]", "(site)/blog/[slug]"]) {
    const src = readFileSync(new URL(`../src/app/${p}/page.tsx`, import.meta.url), "utf8");
    const between = src.slice(src.indexOf("</h1>") + 5, src.lastIndexOf("<p ", src.indexOf("By MTG Compare")));
    assert.match(between, /data-answer="">\s*\{(?:\w+\.)?intro\}/, `${p}: the opening comes right after the heading`);
    assert.doesNotMatch(between, /<(?:p|ul|nav|TocDisclosure)\b/, `${p}: something is said before the answer`);
  }
  // Drawn there, so the body leaves it out; the ranked guide, with its own answer line, keeps its opening in the body.
  assert.match(readFileSync(new URL("../src/content/guides/kit.tsx", import.meta.url), "utf8"), /\{outline\.answer\?\.length \? <div className="mt-8">\{outline\.intro\}<\/div> : null\}/);
});

test("the pages ChatGPT opens most open with a price and a day too: both homes, All sealed, the deals and the sale pages (2026-12-22)", () => {
  const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  const after = (p: string) => src(p).slice(src(p).indexOf("</h1>") + 5);
  // The landing page's line stands first in the server HTML, for a reader that runs no script.
  assert.match(after("app/(site)/page.tsx"), /^\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<HomeLine initial=\{line\}>/);
  // The slogan the owner approved, then the price.
  assert.match(after("app/[region]/page.tsx"), /^[\s\S]{0,260}data-answer="">\s*Every price\. One look\.\{" "\}\s*\{line\.length > 0 \? \(\s*<>\s*<AnswerParts parts=\{line\} \/> \{SITE_NAME\} checks/);
  for (const p of ["app/[region]/sealed/Browse.tsx", "app/[region]/deals/page.tsx", "components/SaleSeasonPage.tsx"]) {
    const rest = after(p);
    const line = rest.indexOf("<AnswerParts");
    assert.ok(line > 0, `${p}: no answer`);
    assert.doesNotMatch(rest.slice(rest.indexOf("<p "), line), /<\/(p|h2|li)>/, `${p}: something is said before the answer`);
  }
});

test("the ranked guide opens with the box at the top, where it is cheapest and what a pack comes to, the two after it, and the Collector box apart", () => {
  const fact = (name: string, cents: number, store: string | null, more: Partial<BestFact> = {}): BestFact => ({ name, cents, perPack: Math.round(cents / 30), stores: 113, store: store ? { name: store, cents } : null, tcgplayer: false, ...more });
  const play = [fact("Marvel Super Heroes", 9500, "4GS Games"), fact("Aetherdrift", 9900, null), fact("Lorwyn Eclipsed", 10000, null)];
  const collector = fact("Innistrad: Midnight Hunt", 24500, "Castle Game Shoppe", { perPack: 2042, stores: 5 });
  assert.equal(
    partsText(bestAnswer(REGIONS.us, play, collector, DAY)),
    "Best Play Booster box in the US on 22 Dec 2026: Marvel Super Heroes, $95.00 ($3.17 a pack, 113 stores). Next: Aetherdrift $99.00, Lorwyn Eclipsed $100. Best Collector Booster box: Innistrad: Midnight Hunt, $245.",
  );
  // TCGplayer asks less than every store: its price is named as its own, with the cheapest store's beside it.
  const tcg = fact("Aetherdrift", 9900, null, { stores: 76, store: { name: "Geekery Games", cents: 9995 }, tcgplayer: true });
  assert.equal(partsText(bestAnswer(REGIONS.us, [tcg], null, DAY)), "Best Play Booster box in the US on 22 Dec 2026: Aetherdrift, $99.00 on TCGplayer, $99.95 at a store ($3.30 a pack, 76 stores).");
  // No store known for the price: the price alone. Nothing to rank: no line, and no Collector box in its place.
  assert.equal(partsText(bestAnswer(REGIONS.uk, [fact("Aetherdrift", 10995, null, { stores: 1 })], null, null)), "Best Play Booster box in the UK today: Aetherdrift, £109.95 (£3.67 a pack, 1 store).");
  assert.deepEqual(bestAnswer(REGIONS.uk, [], collector, DAY), []);
});

test("the landing page's line is a real store's price in every region, and none is made up where no store has a box", async () => {
  const before = process.env.PUBLIC_DATA_MODE;
  process.env.PUBLIC_DATA_MODE = "files";
  const R = require("react") as { cache?: unknown };
  if (typeof R.cache !== "function") R.cache = (fn: unknown) => fn;
  try {
    const { homeLine } = await import("../src/lib/home-line");
    const { productPage, wantedOfType } = await import("../src/lib/data");
    const { REGION_LIST } = await import("../src/lib/regions");
    const { money } = await import("../src/lib/format");
    let said = 0;
    for (const r of REGION_LIST) {
      const parts = await homeLine(r);
      const wanted = (await wantedOfType(r.market, "Play Booster Box")).filter((p) => p.inStockStores > 0);
      if (!parts.length) {
        assert.equal(wanted.length, 0, `${r.region}: a store has a box and the page says none`);
        continue;
      }
      said++;
      const [, name, price] = partsText(parts).match(/^Cheapest (.+) in .+ stores on \d{1,2} [A-Z][a-z]{2} \d{4}: (\S+?)\.$/) ?? [];
      const product = wanted.find((p) => p.name === name);
      assert.ok(product, `${r.region}: ${partsText(parts)}`);
      const rows = (await productPage(product.slug, r.market))!.offers.filter((o) => o.inStock);
      assert.ok(rows.some((o) => !o.marketplace && money(o.priceCents, r.market) === price), `${r.region}: ${price} is not a store row on that page`);
    }
    assert.ok(said >= 5, `only ${said} regions say a price`);
  } finally {
    if (before === undefined) delete process.env.PUBLIC_DATA_MODE;
    else process.env.PUBLIC_DATA_MODE = before;
  }
});
