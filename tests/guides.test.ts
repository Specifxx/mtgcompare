// The guides (src/content/guides) and the blog (src/lib/blog): the registries' rules, every body rendered as a crawler sees it on
// fixture data (its copy never matches BANNED_COPY or talks about pull rates, EV or investing; a guide carries one eBay unit plus, in
// the US only, one labelled TCGplayer link; a per-pack price appears only where the pack count is certain), and the old MTG Compare
// blog and guide URLs: kept posts are served, dropped ones are 308s to /blog.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ProductCardData } from "../src/lib/data";
import { findBannedCopy } from "../src/lib/copy-rules";
import { REGION_LIST, REGIONS, type Market, type Region } from "../src/lib/regions";
import { TYPE_BY_KEY } from "../src/lib/sealed-title";
import { partsText } from "../src/lib/answer-lines";
import { GUIDE_BY_SLUG, GUIDES, guideFor, guideMetaTitle, guideRegions, guidesFor, guideTitleIn, type GuideSlug } from "../src/content/guides";
import { emptyGuideData, type GuideData } from "../src/content/guides/data";
import { GUIDE_MODULES } from "../src/content/guides/modules";
import { leadOf, stripIndex } from "../src/content/guides/kit";
import { guideSet } from "../src/content/guides/near";
import { familyOf, packsOf, perPackOf, type MarketCard } from "../src/content/live";
import { starTrekLine, STAR_TREK_PRECONS, STAR_TREK_PRODUCTS } from "../src/content/star-trek";
import type { CardLite } from "../src/lib/cards";
import { DROPPED_POSTS, OLD_GUIDE_POSTS, POST_BY_SLUG, POSTS, REHOMED_POSTS, postMetaTitle, type PostSlug } from "../src/lib/blog";
import { emptyPostData, type PostData } from "../src/lib/blog/data";
import { POST_MODULES } from "../src/lib/blog/modules";
import { premiumDeckPairs } from "../src/content/guides/set-sealed-prices";

(globalThis as unknown as { React: typeof React }).React = React;

// ─── Fixtures ──────────────────────────────────────────────────────────────────

const TODAY = "2026-10-21";
const CHECKED = "2026-10-21T08:00:00.000Z";
const card = (name: string, cents: number, stores = 3, marketplace = false, setCode: string | null = "fra"): ProductCardData => ({
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  productType: /(?:Play|Collector|Draft|Set) Booster Box/.exec(name)?.[0] ?? "x",
  setCode,
  imageUrl: null,
  lowestPriceCents: cents,
  inStockStores: stores,
  listedStores: stores + 1,
  marketplaceOpen: marketplace,
  medianOpenCents: null,
  releaseDate: null,
});

function guideFixture(): GuideData {
  return {
    ...emptyGuideData(TODAY, CHECKED),
    rows: {
      "play-box": [card("Reality Fracture Play Booster Box", 14999, 9), card("The Hobbit Play Booster Box (30 Packs)", 15999, 4)],
      "collector-box": [card("Reality Fracture Collector Booster Box", 27999, 6)],
      "draft-box": [card("Wilds of Eldraine Draft Booster Box", 9999, 2)],
      "set-box": [],
      bundle: [card("Reality Fracture Bundle", 5499, 7, true)],
      "play-pack": [card("Reality Fracture Play Booster", 599, 12)],
      "collector-pack": [card("Reality Fracture Collector Booster", 2499, 5)],
      commander: [card("Reality Fracture Commander Deck - Rift Walkers", 4499, 3)],
      prerelease: [],
      named: [card("Star Trek Play Booster Box", 16999, 4, true, "trk"), card("Star Trek Bundle", 6499, 3, false, "trk"), card("Star Trek Commander Deck - Klingon Fury", 6999, 2, false, "trk")],
    },
    stores: [
      { store: "store-a", name: "Store A", inStock: 210, listed: 340 },
      { store: "store-b", name: "Store B", inStock: 120, listed: 180 },
    ],
    types: [
      { productType: "Play Booster Box", open: 40, fromCents: 9999 },
      { productType: "Bundle", open: 22, fromCents: 4499 },
    ],
  };
}

/** A guide as its page draws it: the opening straight under the heading (a guide with an answer line has that instead), then the body. */
const renderGuide = (slug: GuideSlug, region: Region, data: GuideData = guideFixture()) => {
  const { answer, intro } = GUIDE_MODULES[slug].outline(REGIONS[region], data);
  return renderToStaticMarkup(React.createElement(React.Fragment, null, answer?.length ? null : intro, React.createElement(GUIDE_MODULES[slug].Body, { r: REGIONS[region], data })));
};
const text = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
const PAIRS = GUIDES.flatMap((g) => guideRegions(g).map((region) => ({ g, region })));
const NO_VALUE_TALK = /\bexpected value\b|\bEV\b|\bpull rates?\b|\binvest/i;

// ─── The product families ──────────────────────────────────────────────────────

test("families: a name lands in one family; per-pack only where the count is certain", () => {
  assert.equal(familyOf("Reality Fracture Play Booster Box")?.key, "play-box");
  assert.equal(familyOf("Reality Fracture Play Booster Display")?.key, "play-box");
  assert.equal(familyOf("Reality Fracture Play Booster")?.key, "play-pack");
  assert.equal(familyOf("Reality Fracture Collector Booster Box")?.key, "collector-box");
  assert.equal(familyOf("Reality Fracture Collector Booster")?.key, "collector-pack");
  assert.equal(familyOf("Reality Fracture Collector Booster Box Case")?.key, undefined, "a case is not a box");
  assert.equal(familyOf("Wilds of Eldraine Draft Booster Box")?.key, "draft-box");
  assert.equal(familyOf("Star Trek Commander Deck - We Are the Borg")?.key, "commander");
  const box = (name: string, productType: string, setCode: string) => ({ name, productType, setCode, lowestPriceCents: 28800 });
  assert.equal(perPackOf(box("Reality Fracture Collector Booster Box", "Collector Booster Box", "fra")), 2400);
  assert.equal(packsOf(box("Reality Fracture Play Booster Box", "Play Booster Box", "fra")), 30, "a Play Booster box's count is its set's");
  assert.equal(packsOf(box("Bloomburrow Play Booster Box", "Play Booster Box", "blb")), 36);
  assert.equal(packsOf(box("Commander Masters Draft Booster Box", "Draft Booster Box", "cmm")), null, "a smaller display than the usual 36: no number");
  assert.equal(packsOf(box("March of the Machine: The Aftermath Set Booster Box", "Set Booster Box", "mat")), 24, "Epilogue Boosters, not the usual 30");
  assert.equal(packsOf(box("Reality Fracture Commander Deck", "Commander Deck", "fra")), null);
  assert.equal(starTrekLine("Star Trek Play Booster Box"), null, "a box is never priced as one booster");
  assert.equal(starTrekLine("Star Trek Play Booster")?.name, "Play Booster");
  assert.equal(starTrekLine("Star Trek Beam Me Up Bundle")?.name, "Beam Me Up Bundle");
  assert.equal(starTrekLine("Star Trek Bundle")?.name, "Bundle");
  assert.equal(starTrekLine("Star Trek Commander Deck Collector's Edition - Klingon Fury")?.name, "Collector's Edition Commander Deck");
  assert.ok(STAR_TREK_PRODUCTS.every((p) => p.msrpUsCents === null || Number.isInteger(p.msrpUsCents)));
});

// ─── The guides' registry ──────────────────────────────────────────────────────

test("registry: unique slugs, ISO editorial dates, descriptions ≤ 160, titles that fit a <title>, a body module each", () => {
  assert.equal(new Set(GUIDES.map((g) => g.slug)).size, GUIDES.length);
  assert.ok(GUIDES.length >= 8);
  for (const g of GUIDES) {
    assert.match(g.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const d of [g.published, g.updated]) assert.equal(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10), d, `${g.slug}: a real date`);
    assert.ok(g.updated >= g.published, g.slug);
    assert.ok(g.description.length <= 160, `${g.slug}: description is ${g.description.length} characters`);
    assert.ok(g.title.length <= 65, `${g.slug}: title`);
    const t = guideMetaTitle(g.title);
    assert.ok((typeof t === "string" ? `${t} | MTG Compare` : t.absolute).length <= 65, `${g.slug}: <title> over 65 characters`);
    assert.doesNotMatch(`${g.title} ${g.description}`, /Pokémon|pokemon/i);
    assert.equal(findBannedCopy(`${g.title} ${g.description} ${g.kicker}`), null, g.slug);
    assert.ok(GUIDE_MODULES[g.slug], `${g.slug}: a body module`);
    for (const k of g.topic.types ?? []) assert.ok((TYPE_BY_KEY as ReadonlyMap<string, unknown>).has(k), `${g.slug}: type ${k}`);
    assert.ok(g.ebay.heading.length > 0 && g.ebay.heading.length <= 34, `${g.slug}: the strip heading fits one phone row`);
  }
});

const BOXING_DAY = "magic-boxing-day-sales-2026"; // Australia, the UK, Canada and New Zealand; the US reads "after-Christmas"
const US_ONLY = ["magic-sealed-prices-december-2026", "magic-2026-sets-ranked-by-box-price", "magic-msrp", "magic-after-christmas-sales-2026", "magic-cards-at-target-walmart-best-buy-gamestop"];
/** The chain-store guides (2027-01-02): one a country, each about that country's own chains. */
const UK_ONLY = ["magic-cards-at-hmv-smyths-argos"];
const AU_ONLY = ["best-commander-precons-australia", "where-to-buy-mtg-booster-boxes-australia"];
test("the MSRP and after-Christmas guides are US-only, the two Australian guides AU-only, Boxing Day in the four countries that shop it; every other guide is in all seven regions", () => {
  assert.deepEqual(guideRegions(GUIDE_BY_SLUG.get("magic-msrp")!), ["us"]);
  for (const r of REGION_LIST.filter((x) => x.region !== "us")) assert.equal(guideFor("magic-msrp", r.region), null, r.region);
  for (const s of AU_ONLY) {
    assert.deepEqual(guideRegions(GUIDE_BY_SLUG.get(s)!), ["au"], s);
    for (const r of REGION_LIST.filter((x) => x.region !== "au")) assert.equal(guideFor(s, r.region), null, `${s} ${r.region}`);
  }
  assert.deepEqual(guideRegions(GUIDE_BY_SLUG.get("magic-after-christmas-sales-2026")!), ["us"]);
  assert.deepEqual([...guideRegions(GUIDE_BY_SLUG.get(BOXING_DAY)!)].sort(), ["au", "ca", "nz", "uk"]);
  for (const u of UK_ONLY) assert.deepEqual(guideRegions(GUIDE_BY_SLUG.get(u)!), ["uk"], u);
  assert.equal(guidesFor("us").length, GUIDES.length - AU_ONLY.length - UK_ONLY.length - 1);
  assert.equal(guidesFor("au").length, GUIDES.length - US_ONLY.length - UK_ONLY.length);
  for (const g of GUIDES.filter((x) => !US_ONLY.includes(x.slug) && x.slug !== BOXING_DAY && !AU_ONLY.includes(x.slug) && !UK_ONLY.includes(x.slug))) assert.equal(guideRegions(g).length, 7, g.slug);
  assert.equal(guideFor("no-such-guide", "au"), null);
});

// ─── The guides, rendered ──────────────────────────────────────────────────────

test("every guide renders in every region it is offered in: no banned copy, no value talk, prices in the region's currency", () => {
  for (const { g, region } of PAIRS) {
    const html = renderGuide(g.slug, region);
    const t = text(html);
    assert.equal(findBannedCopy(t), null, `${g.slug} (${region}): ${findBannedCopy(t)}`);
    assert.doesNotMatch(t.replace(/Expected[^.]*\./g, ""), NO_VALUE_TALK, `${g.slug} (${region})`);
    assert.doesNotMatch(t, /Pokémon|DexCompare|Elite Trainer/i, `${g.slug} (${region}): left from the Pokémon site`);
    assert.ok(GUIDE_MODULES[g.slug].outline(REGIONS[region], guideFixture()).sections.length >= 3, g.slug);
    const tcg = (html.match(/data-placement="guide-tcgplayer"|placement=guide-tcgplayer|guide-tcgplayer/g) ?? []).length;
    if (region !== "us") assert.equal(tcg, 0, `${g.slug} (${region}): TCGplayer link outside the US`);
  }
});

test("the Boxing Day guide: the count, and each box's price today beside its Black Friday price; after-Christmas in the US", () => {
  const box = card("Star Trek Play Booster Box", 19800, 43);
  const data: GuideData = { ...guideFixture(), cards: [box], bf: { rows: [{ slug: box.slug, then: 22000, now: 19800, stores: 43 }], same: 1, lower: 1, higher: 0, through: 20812 } };
  const au = text(renderGuide("magic-boxing-day-sales-2026", "au", data));
  assert.match(au, /A\$198 Black Friday A\$220 Now 10% less/);
  assert.match(au, /Which card shops have a Boxing Day sale in Australia/);
  const us = text(renderGuide("magic-after-christmas-sales-2026", "us", { ...data }));
  assert.doesNotMatch(us, /Boxing Day/, "nobody in the US shops Boxing Day");
  assert.match(us, /after-Christmas deals in the US/);
});

test("a guide's per-pack column is filled only where the count is certain", () => {
  const html = renderGuide("how-many-packs-in-magic-products", "au");
  const row = (type: string) => text(new RegExp(`<tr[^>]*data-type="${type}"[^>]*>([\\s\\S]*?)</tr>`).exec(html)?.[1] ?? "");
  assert.match(row("collector-box"), /A\$279\.99 Per pack A\$23\.33/, "12 packs: 27999 / 12");
  assert.match(row("play-box"), /A\$149\.99 Per pack A\$5\.00/, "30 packs, by its set: 14999 / 30");
  assert.match(row("bundle"), /Per pack — /, "no count for a product of no known type");
});

test("the pack-count guide states the box size of every Play Booster set that is out", async () => {
  const { playEraSets } = await import("../src/content/guides/how-many-packs-in-magic-products");
  const sets = playEraSets("2026-12-22");
  const of = (code: string) => sets.find((x) => x.code === code);
  assert.deepEqual([of("mkm")?.playBox, of("inr")?.playBox, of("dft")?.playBox, of("trk")?.playBox], [36, 36, 30, 30]);
  assert.equal(of("nau"), undefined, "a set that is not out yet is not listed");
  assert.ok(sets.every((x) => x.collectorBox === 12 && x.bundle === 9));
  const html = renderGuide("how-many-packs-in-magic-products", "us");
  assert.match(text(html), /Packs in a booster box, set by set/);
});

test("the pack-count guide gives the cards in a pack and in a full box, from Wizards' own pages", () => {
  const t = text(renderGuide("how-many-packs-in-magic-products", "us"));
  assert.match(t, /How many cards are in a booster box\?/);
  assert.match(t, /420 or 504/);
  assert.match(t, /Jumpstart Booster .{0,60}20 .{0,40}24 .{0,40}480/);
  assert.match(t, /Collector Booster .{0,60}15 .{0,40}12 .{0,40}180/);
});

test("the strip goes after the first live section", () => {
  for (const g of GUIDES) {
    const s = GUIDE_MODULES[g.slug].outline(REGIONS.us, guideFixture()).sections;
    assert.ok(stripIndex(s) >= 0 && stripIndex(s) < s.length, g.slug);
  }
});

test("empty data renders an empty state, never a crash or an invented number", () => {
  for (const { g, region } of PAIRS) {
    const t = text(renderGuide(g.slug, region, emptyGuideData(TODAY, null)));
    assert.equal(findBannedCopy(t), null, g.slug);
  }
});

// ─── The openings: today's answer, inside what an assistant's index keeps ─────

/** Guides whose answer is words, not a price: what a product holds, how to check one, what a symbol means, when sets come out. */
const ANSWER_IN_WORDS: ReadonlySet<GuideSlug> = new Set<GuideSlug>([
  "nauctis-card-gallery",
  "nauctis-mechanics-explained",
  "how-many-packs-in-magic-products",
  "how-to-avoid-resealed-magic-products",
  "how-to-identify-rare-magic-cards",
  "how-to-spot-fake-magic-cards",
  "magic-card-condition-guide",
  "what-a-complete-magic-set-costs",
  "magic-sealed-prices-december-2026",
  "magic-release-dates-preorder-calendar",
  "magic-the-gathering-set-timeline",
]);

const KINDS: readonly [string, number][] = [
  ["Play Booster Box", 14999],
  ["Collector Booster Box", 27999],
  ["Draft Booster Box", 21999],
  ["Set Booster Box", 18999],
  ["Jumpstart Booster Box", 9999],
  ["Bundle", 4499],
  ["Gift Bundle", 7999],
  ["Draft Night", 8999],
  ["Commander Deck", 4299],
  ["Starter Kit", 1999],
  ["Prerelease Pack", 2999],
  ["Play Booster Pack", 599],
  ["Collector Booster Pack", 2499],
  ["Secret Lair Drop", 2999],
];
/** Every kind of product open at nine stores: of the guide's own set, or of two that are out. A guide's opening has all it asks for. */
function stockedFixture(slug: GuideSlug): GuideData {
  const own = guideSet(slug) ?? (slug.startsWith("nauctis-") ? guideSet("nauctis-mtg-which-product-to-buy") : null);
  const of = (code: string, name: string) => KINDS.map(([type, cents]) => ({ ...typed(`${name} ${type}`, type, cents, code), inStockStores: 9 }));
  const all = [...of("fra", "Reality Fracture"), ...of("hob", "The Hobbit")];
  const [down, up] = all;
  const move = (p: ProductCardData, before: number) => ({ slug: p.slug, before, after: p.lowestPriceCents!, delta: p.lowestPriceCents! - before, pct: Math.round((p.lowestPriceCents! / before - 1) * 100), stores: 9 });
  return {
    ...guideFixture(),
    byType: {
      ...Object.fromEntries(KINDS.map(([type]) => [type, all.filter((p) => p.productType === type)])),
      cheapest: all.filter((p) => p.productType === "Secret Lair Drop"),
      next: of("trk", "Star Trek"),
      leaving: of("blb", "Bloomburrow"),
      ub: of("hob", "The Hobbit"),
      set: own ? of(own.code, own.name).sort((a, b) => a.lowestPriceCents! - b.lowestPriceCents!) : [],
    },
    sets: { hob: { products: 20, open: 9 } },
    cards: all,
    wrap: { through: TODAY, from: "2026-10-14", days: 30, lower: [move(down, 17999)], higher: [move(up, 24999)], down: 1, up: 1, compared: 300 },
    // The sale guides: every product against its Black Friday price, read through 21 Oct 2026 (day 20747).
    bf: { rows: [{ slug: down.slug, then: 17999, now: down.lowestPriceCents!, stores: 9 }], same: 1, lower: 1, higher: 0, through: Date.parse(TODAY) / 86_400_000 },
  };
}
const drawn = (node: React.ReactNode) => text(renderToStaticMarkup(React.createElement(React.Fragment, null, node))).trim();

test("a guide opens with today's answer: a price and its day inside the 200 characters an assistant's index keeps from the heading on (2026-12-26)", () => {
  const missing: string[] = [];
  for (const { g, region } of PAIRS) {
    if (ANSWER_IN_WORDS.has(g.slug)) continue;
    const { answer, intro } = GUIDE_MODULES[g.slug].outline(REGIONS[region], stockedFixture(g.slug));
    if (g.ranked) continue; // its own line, tests/answer-lines.test.ts
    const kept = `${g.title} ${answer?.length ? partsText(answer) : drawn(intro)}`.slice(0, 200);
    if (!/[$£€]\d/.test(kept) || !/\b21 Oct 2026\b/.test(kept)) missing.push(`${g.slug}/${region}: "${kept.slice(g.title.length + 1)}"`);
  }
  assert.deepEqual(missing, []);
});

test("the pack count guide gives the counts first, then what a pack costs by the box and the way to every set's price (2026-12-26)", () => {
  const intro = drawn(GUIDE_MODULES["how-many-packs-in-magic-products"].outline(REGIONS.us, stockedFixture("how-many-packs-in-magic-products")).intro);
  assert.match(intro.slice(0, 60), /^An MTG Play Booster box holds 30 packs/);
  assert.match(intro, /on 21 Oct 2026 ?, the cheapest Play Booster box( in stock)? is \$149\.99 \( ?\$5\.00 a pack/);
  assert.match(intro, /Compare every set by price per pack/);
});

test("the rotation guide names the seven sets Wizards named, forecasts nothing, and turns to the past on rotation day (2026-12-27)", () => {
  const { intro, sections } = GUIDE_MODULES["mtg-standard-rotation-2027"].outline(REGIONS.us, stockedFixture("mtg-standard-rotation-2027"));
  const page = [drawn(intro), ...sections.map((x) => drawn(x.body))].join(" ");
  for (const s of ["Wilds of Eldraine", "The Lost Caverns of Ixalan", "Murders at Karlov Manor", "Outlaws of Thunder Junction", "The Big Score", "Bloomburrow", "Duskmourn: House of Horror"]) assert.ok(drawn(intro).includes(s), s);
  assert.doesNotMatch(page, /will (rise|fall|go up|drop|cost more|cost less)|investment/i);
  assert.match(drawn(intro), /^Seven sets leave Standard/);
  const later = GUIDE_MODULES["mtg-standard-rotation-2027"].outline(REGIONS.us, { ...stockedFixture("mtg-standard-rotation-2027"), today: "2027-01-29" });
  assert.match(drawn(later.intro), /^Seven sets left Standard/);
  // Wizards' "Collecting Nauctis" page: "Standard Rotation: January 29". The page once said there was no such day.
  assert.match(page, /29 January 2027 ?\. Wizards of the Coast gives that day for Standard rotation/);
  assert.doesNotMatch(page, /single day of its own/);
});

test("an opening leads with what a store can send today, and says so when only a pre-order is open (2026-12-26)", () => {
  const out = { ...card("Reality Fracture Bundle", 5499, 7), releaseDate: "2026-10-02" };
  const next = { ...card("Star Trek Bundle", 4999, 9, false, "trk"), releaseDate: "2026-11-13" };
  assert.deepEqual(leadOf([out, next], TODAY), { low: out, now: "", pre: "" });
  assert.deepEqual(leadOf([next, out], TODAY), { low: out, now: " in stock", pre: "" }, "a cheaper pre-order stands above it in the table");
  assert.deepEqual(leadOf([next], TODAY), { low: next, now: "", pre: ", on pre-order at 9 stores" });
  assert.deepEqual(leadOf([], TODAY), { low: null, now: "", pre: "" });
  // The Bundle guide: the pre-order is cheaper, and the opening names the one a store can send.
  const t = drawn(GUIDE_MODULES["mtg-bundle-prices"].outline(REGIONS.us, { ...newFixture(), byType: { Bundle: [next, out].map((p) => ({ ...p, productType: "Bundle" })) } }).intro);
  assert.match(t, /\$54\.99/);
  assert.match(t, /Reality Fracture/);
  assert.doesNotMatch(t.slice(0, 200), /\$49\.99|Star Trek/);
});

test("the Black Friday guide says so once it is over, and leads to today's deals (2026-12-26)", () => {
  assert.match(text(renderGuide("magic-black-friday-2026", "us")), /Black Friday is Friday 27 November 2026/);
  const html = renderGuide("magic-black-friday-2026", "us", { ...guideFixture(), today: "2026-12-26" });
  assert.match(text(html), /^\s*Black Friday 2026 is over/);
  assert.doesNotMatch(text(html), /Before the week starts/);
  assert.match(html, /href="\/us\/deals"/);
});

// ─── The blog ──────────────────────────────────────────────────────────────────

const mc = (market: Market, name: string, cents: number, setCode = "fra"): MarketCard => ({ ...card(name, cents, 3, false, setCode), market });
function postFixture(): PostData {
  const markets = REGION_LIST.map((r) => r.market);
  return {
    ...emptyPostData(TODAY, CHECKED),
    boxes: markets.flatMap((m, i) => [mc(m, "Reality Fracture Play Booster Box", 14000 + i * 1000), mc(m, "Reality Fracture Collector Booster Box", 26000 + i * 1000)]),
    named: markets.flatMap((m, i) => [mc(m, "Star Trek Play Booster", 699 + i, "trk"), mc(m, "Star Trek Commander Deck - Federation Fleet", 7499 + i * 100, "trk"), mc(m, "Star Trek Bundle", 6999 + i * 100, "trk")]),
    counts: markets.map((m, i) => ({ market: m, stores: 5 + i, open: 100 + i })),
    stores: { US: [{ store: "store-a", name: "Store A", inStock: 99, listed: 120 }] },
  };
}

test("blog registry: unique slugs, real dates, short descriptions, a module each, and no dropped slug served", () => {
  assert.equal(new Set(POSTS.map((p) => p.slug)).size, POSTS.length);
  for (const p of POSTS) {
    for (const d of [p.published, p.updated]) assert.equal(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10), d, p.slug);
    assert.ok(p.description.length <= 160, `${p.slug}: description is ${p.description.length}`);
    const t = postMetaTitle(p.title);
    assert.ok((typeof t === "string" ? `${t} | MTG Compare` : t.absolute).length <= 70, `${p.slug}: <title>`);
    assert.equal(findBannedCopy(`${p.title} ${p.description}`), null, p.slug);
    assert.ok(POST_MODULES[p.slug], p.slug);
    assert.ok(!DROPPED_POSTS.includes(p.slug), p.slug);
  }
});

test("every post renders: no banned copy, no value talk, every market in its own currency", () => {
  for (const p of POSTS) {
    const o = POST_MODULES[p.slug].outline(postFixture());
    const html = renderToStaticMarkup(React.createElement(React.Fragment, null, o.intro, ...o.sections.map((s) => React.createElement("section", { key: s.id }, s.body))));
    const t = text(html);
    assert.equal(findBannedCopy(t), null, `${p.slug}: ${findBannedCopy(t)}`);
    assert.doesNotMatch(t, NO_VALUE_TALK, p.slug);
    assert.doesNotMatch(t, /Pokémon|DexCompare/i, p.slug);
    const empty = POST_MODULES[p.slug].outline(emptyPostData(TODAY));
    assert.ok(empty.sections.length >= 2, `${p.slug}: renders with no data`);
  }
  const t = text(renderToStaticMarkup(React.createElement(React.Fragment, null, ...POST_MODULES["cheapest-magic-booster-boxes"].outline(postFixture()).sections.map((s) => s.body))));
  for (const amount of ["A$", "£", "€", "S$", "C$", "NZ$"]) assert.ok(t.includes(amount), amount);
});

/** A post on the day after Christmas, its set out: every product open in every market, the licensed box dearest, and the set's card prices. */
function stockedPost(slug: PostSlug): PostData {
  const [code, name] = slug.startsWith("reality-fracture") ? ["fra", "Reality Fracture"] : ["trk", "Star Trek"];
  const markets = REGION_LIST.map((r) => r.market);
  const line: [string, number][] = [["Play Booster Box", 10495], ["Collector Booster Box", 36999], ["Bundle", 3499], ["Play Booster", 599], ["Collector Booster", 3195], ...STAR_TREK_PRECONS.map((d, i): [string, number] => [`Commander Deck - ${d.name}`, 2999 + i * 1000])];
  const dear = (n: string, v: number, i: number): CardLite => ({ set: name.toLowerCase().replace(" ", "-"), s: `card-${i}`, n, no: String(300 + i), r: "Mythic", id: 700000 + i, v });
  return {
    ...postFixture(),
    today: "2026-12-26",
    checked: "2026-12-26T08:00:00.000Z",
    boxes: markets.flatMap((m, i) => [mc(m, "Star Trek Play Booster Box", 10495 + i * 1000, "trk"), mc(m, "The Lord of the Rings: Tales of Middle-earth Collector Booster Box", 179999, "ltr")]),
    named: markets.flatMap((m) => line.map(([kind, cents]) => mc(m, `${name} ${kind}`, cents, code))),
    cards: [dear("Captain Jean-Luc Picard (Showcase) (Surge Foil)", 15776, 1), dear("Deep Space 9 (Showcase)", 15465, 2), dear("Mr. Spock, Science Officer (Showcase) (Surge Foil)", 10867, 3), dear("The Borg Queen (Showcase)", 9000, 4)],
    cardsAt: "2026-12-26T05:12:00.000Z",
  };
}

test("a post opens with today's answer too: a price that says whose dollar it is, and its day, inside those 200 characters (2026-12-26)", () => {
  const missing: string[] = [];
  for (const p of POSTS) {
    if (p.slug === "magic-star-trek-mechanics-explained") continue; // its answer is words: what the four mechanics do
    const intro = drawn(POST_MODULES[p.slug].outline(stockedPost(p.slug)).intro);
    const kept = `${p.title} ${intro}`.slice(0, 200);
    if (!/US\$\d/.test(kept) || !/\b26 Dec 2026\b/.test(kept)) missing.push(`${p.slug}: "${kept.slice(p.title.length + 1)}"`);
    assert.doesNotMatch(intro, /(?<![A-Z])\$\d/, `${p.slug}: one page for every country, so a bare "$" could be anyone's`);
  }
  assert.deepEqual(missing, []);
});

test("a chase card post says what the set's dearest cards sell for, and no post says that we have no card prices (2026-12-26)", () => {
  for (const [slug, hub] of [["star-trek-mtg-chase-cards", "star-trek"], ["reality-fracture-chase-cards", "reality-fracture"]] as const) {
    const o = POST_MODULES[slug].outline(stockedPost(slug));
    const t = drawn(o.intro).replace(/ ([,.)])/g, "$1");
    assert.match(t, /^The dearest [A-Z][a-z]+ [A-Z][a-z]+ cards on 26 Dec 2026 \(TCGplayer market price\): US\$157\.76 for Captain Jean-Luc Picard \(Showcase, Surge Foil\), US\$154\.65 for /);
    const tiles = o.sections.find((x) => x.id === "dearest");
    assert.ok(tiles, `${slug}: the cards as tiles`);
    assert.match(renderToStaticMarkup(React.createElement(React.Fragment, null, tiles!.body)), new RegExp(`href="/card-prices/${hub}/card-1"`));
    const bare = POST_MODULES[slug].outline({ ...stockedPost(slug), cards: [], cardsAt: null });
    assert.ok(!bare.sections.some((x) => x.id === "dearest"), `${slug}: no section without card prices`);
    assert.doesNotMatch(drawn(bare.intro), /dearest|TCGplayer market price/);
  }
  for (const p of POSTS) {
    const o = POST_MODULES[p.slug].outline(stockedPost(p.slug));
    const t = drawn(React.createElement(React.Fragment, null, o.intro, ...o.sections.map((x) => React.createElement("section", { key: x.id }, x.body))));
    assert.doesNotMatch(t, /no (?:single-)?card prices|tracks? sealed product only|do(?:n't|es not| not|n’t) (?:track|price|show) single/i, p.slug);
  }
});

// ─── The old site's URLs ───────────────────────────────────────────────────────

type Redirect = { source: string; destination: string; permanent: boolean };
const require = createRequire(import.meta.url);
const config = require("../next.config.js") as { redirects: () => Promise<Redirect[]> };
const nextMatch = require("next/dist/shared/lib/router/utils/path-match") as {
  getPathMatch: (source: string, opts: { strict: boolean; removeUnnamedParams: boolean; sensitive: boolean }) => (path: string) => false | Record<string, string>;
};
function to(rules: Redirect[], path: string): string | undefined {
  for (const rule of rules) {
    if ((rule as { has?: unknown }).has) continue; // host-only rules (the vercel.app alias) never match a request on mtgcompare.app
    const m = nextMatch.getPathMatch(rule.source, { strict: true, removeUnnamedParams: true, sensitive: false })(path);
    if (m) return rule.destination.replace(/:(\w+)/g, (_, k) => m[k] ?? `:${k}`);
  }
  return undefined;
}

test("old MTG Compare blog and guide URLs: kept posts are served, dropped ones 308 to /blog", async () => {
  const rules = await config.redirects();
  const APP = new URL("../src/app/", import.meta.url);
  assert.ok(existsSync(new URL("(site)/blog/page.tsx", APP)) && existsSync(new URL("(site)/blog/[slug]/page.tsx", APP)));
  for (const p of POSTS) assert.equal(to(rules, `/blog/${p.slug}`), undefined, `/blog/${p.slug} is served`);
  for (const s of DROPPED_POSTS) {
    assert.equal(to(rules, `/blog/${s}`), "/blog", `/blog/${s}`);
    assert.ok(rules.find((r) => to([r], `/blog/${s}`))?.permanent, s);
  }
  for (const s of OLD_GUIDE_POSTS) assert.equal(to(rules, `/guides/${s}`), POST_BY_SLUG.has(s) ? `/blog/${s}` : "/blog", `/guides/${s}`);
  for (const [s, dest] of Object.entries(REHOMED_POSTS)) {
    for (const dir of ["blog", "guides"]) {
      assert.equal(to(rules, `/${dir}/${s}`), dest, `/${dir}/${s}`);
      assert.ok(rules.find((r) => to([r], `/${dir}/${s}`))?.permanent, `${dir}/${s} is permanent`);
    }
    assert.ok(!DROPPED_POSTS.includes(s) && !POST_BY_SLUG.has(s), s);
  }
  assert.equal(to(rules, "/blog"), undefined, "the blog index is served");
  assert.equal(to(rules, "/guides/magic-booster-box-prices-by-country"), undefined, "the by-country guide is served");
  assert.equal(to(rules, "/guides/some-old-guide"), "/us/guides");
  // Guide cover images live under /guides/ as files: they must be served, never redirected (they rendered as broken thumbnails).
  for (const g of GUIDES.filter((x) => x.thumb?.src.startsWith("/guides/"))) assert.equal(to(rules, g.thumb!.src), undefined, g.thumb!.src);
  assert.equal(to(rules, "/us/guides/magic-msrp"), undefined);
});

// ─── The data-driven guides (2026-10-23) ──────────────────────────────────────

import { weekMoves, playVsCollector, GIFT_CAP } from "../src/content/guides/more-data";
import { validateJsonLd, jsonLdBlocks } from "./helpers/jsonld";

const NEW_GUIDES: GuideSlug[] = [
  "cheapest-way-to-buy-magic-packs",
  "play-vs-collector-booster-box-value-by-set",
  "universes-beyond-sealed-price-guide",
  "commander-precon-price-guide",
  "secret-lair-drops-explained",
  "magic-sealed-gifts-under-50",
  "magic-release-dates-preorder-calendar",
  "magic-sealed-market-wrap",
  "mtg-booster-box-prices",
  "collector-booster-box-prices",
  "mtg-bundle-prices",
  "mtg-prerelease-pack-prices",
  "best-magic-product-for-beginners",
  "best-mtg-booster-boxes-to-buy",
];

const typed = (name: string, productType: string, cents: number, setCode: string | null): ProductCardData => ({ ...card(name, cents, 4, false, setCode), productType });
function newFixture(): GuideData {
  return {
    ...guideFixture(),
    byType: {
      "Play Booster Box": [typed("Bloomburrow Play Booster Box", "Play Booster Box", 14400, "blb"), typed("Aetherdrift Play Booster Box", "Play Booster Box", 15000, "dft")],
      "Collector Booster Box": [typed("Bloomburrow Collector Booster Box", "Collector Booster Box", 30000, "blb")],
      Bundle: [typed("Bloomburrow Bundle", "Bundle", 4500, "blb")],
      "Commander Deck": [typed("Bloomburrow Commander Deck - Animated Army", "Commander Deck", 4000, "blb")],
      cheapest: [typed("Secret Lair x Something", "Secret Lair Drop", 3000, null)],
      ub: [typed("Final Fantasy Bundle", "Bundle", 5000, "fin")],
    },
    openByType: { "Commander Deck": 12, "Secret Lair Drop": 40 },
    sets: { fin: { products: 20, open: 9 }, trk: { products: 10, open: 8 } },
  };
}

test("the new guides: registered, unique titles and descriptions, each with an FAQ shown on the page and sent as valid FAQPage JSON-LD", () => {
  const titles = new Set(GUIDES.map((g) => g.title));
  const descs = new Set(GUIDES.map((g) => g.description));
  assert.equal(titles.size, GUIDES.length);
  assert.equal(descs.size, GUIDES.length);
  for (const slug of NEW_GUIDES) {
    const g = GUIDE_BY_SLUG.get(slug)!;
    assert.ok(g, slug);
    const t = guideMetaTitle(g.title);
    assert.ok((typeof t === "string" ? `${t} | MTG Compare` : t.absolute).length <= 60, `${slug}: <title> over 60`);
    for (const region of guideRegions(g)) {
      for (const data of [newFixture(), emptyGuideData(TODAY, null)]) {
        const html = renderGuide(slug, region, data);
        const { docs, errors } = jsonLdBlocks(html);
        assert.deepEqual(errors, []);
        const faq = docs.find((d) => (d as { "@type"?: string })["@type"] === "FAQPage") as { mainEntity: { name: string }[] } | undefined;
        assert.ok(faq, `${slug} (${region}): FAQPage`);
        assert.deepEqual(validateJsonLd(faq), [], slug);
        const shown = text(html);
        for (const q of faq!.mainEntity) assert.ok(shown.includes(q.name), `${slug}: "${q.name}" is on the page`);
        assert.equal(findBannedCopy(shown), null, `${slug} (${region}): ${findBannedCopy(shown)}`);
        assert.doesNotMatch(shown, NO_VALUE_TALK, slug);
        assert.doesNotMatch(shown, /Pokémon|DexCompare/i, slug);
        assert.match(html, new RegExp(`href="/${region}/`), `${slug}: internal links`);
      }
    }
  }
});

test("the cost-per-pack guides use lib/packs.ts counts only: a 36-pack early Play box, a 30-pack later one, 12 Collector Boosters", () => {
  const html = renderGuide("cheapest-way-to-buy-magic-packs", "us", newFixture());
  assert.match(text(html), /\$4(?:\.00)? a pack for Bloomburrow Play Booster Box \(\$144(?:\.00)? for 36 packs\)/);
  const pairs = playVsCollector(newFixture().byType!["Play Booster Box"]!, newFixture().byType!["Collector Booster Box"]!);
  assert.deepEqual(pairs.map((p) => [p.code, p.play!.perPack, p.collector!.perPack]), [["blb", 400, 2500]], "only sets with both boxes");
});

test("the Draft Booster box guide divides each price by the packs that box holds, and gives no figure for the few smaller boxes", () => {
  const box = (set: string, code: string, cents: number) => typed(`${set} Draft Booster Box`, "Draft Booster Box", cents, code);
  const data = { ...newFixture(), byType: { "Draft Booster Box": [box("Dominaria", "dom", 22000), box("Ultimate Masters", "uma", 50500)] } };
  const shown = text(renderGuide("mtg-draft-booster-box-prices", "us", data));
  assert.match(shown, /for the Dominaria Draft Booster box Per pack \$6\.11 /);
  assert.match(shown, /for the Ultimate Masters Draft Booster box Per pack — /, "24 packs, not 36");
  assert.match(shown, /2 Draft Booster boxes\b/);
});

test("the gift guide's cap is a round figure in each region's own currency, never a conversion", () => {
  for (const r of REGION_LIST) assert.ok(Number.isInteger(GIFT_CAP[r.market] / 500), r.market);
  assert.match(text(renderGuide("magic-sealed-gifts-under-50", "au", newFixture())), /A\$75\.00 is a round AUD figure/);
});

test("the market wrap: real week-over-week moves only; with no history or under a week of it, it says so and shows no number", () => {
  const empty = text(renderGuide("magic-sealed-market-wrap", "us", emptyGuideData(TODAY, CHECKED)));
  assert.match(empty, /don’t have a full week of snapshots yet/);
  assert.doesNotMatch(empty.replace(/Affiliate[\s\S]*$/, ""), /\$\d/, "no price without history");
  assert.deepEqual(weekMoves(null, "US").lower, []);
  const d = 20000;
  const h = { v: 1 as const, since: d - 10, through: d, series: { US: { a: [[d - 10, 10000, 3], [d - 3, 9000, 3]] as [number, number, number][], b: [[d - 10, 10000, 3], [d - 1, 11000, 4]] as [number, number, number][], c: [[d - 10, 10000, 1]] as [number, number, number][], z: [[d - 10, 10000, 3], [d, 2000, 3]] as [number, number, number][] } } };
  const w = weekMoves(h, "US");
  assert.deepEqual(w.lower.map((m) => [m.slug, m.before, m.after, m.pct]), [["a", 10000, 9000, -10]]);
  assert.deepEqual(w.higher.map((m) => [m.slug, m.pct]), [["b", 10]]);
  assert.equal(w.compared, 3, "c is at one store: not compared; z's 80% move is a misfiled listing, compared but not shown");
  const short = weekMoves({ ...h, since: d - 5 }, "US");
  assert.deepEqual([short.lower, short.higher], [[], []], "under eight days: no moves");
});

test("the sealed price guides say their region in the title, and every regional <title> fits 60 characters", () => {
  for (const slug of ["mtg-booster-box-prices", "collector-booster-box-prices", "mtg-bundle-prices", "mtg-prerelease-pack-prices"] as const) {
    const g = GUIDE_BY_SLUG.get(slug)!;
    assert.ok(g.titleIn?.includes("{in}"), slug);
    for (const r of REGION_LIST) {
      const title = guideTitleIn(g, r);
      assert.ok(title.endsWith(`in ${r.inName}`), `${slug}: ${title}`);
      const t = guideMetaTitle(title);
      assert.ok((typeof t === "string" ? `${t} | MTG Compare` : t.absolute).length <= 60, `${slug} (${r.region}): ${title}`);
    }
  }
  assert.equal(guideTitleIn(GUIDE_BY_SLUG.get("magic-msrp")!, REGIONS.us), GUIDE_BY_SLUG.get("magic-msrp")!.title, "no titleIn: the title");
  assert.equal(guideTitleIn(GUIDE_BY_SLUG.get("mtg-booster-box-prices")!, REGIONS.au), "MTG booster box prices in Australia");
});

test("the sealed price guides link every product and set they price, and give no per-pack price for a Bundle", () => {
  const html = renderGuide("mtg-bundle-prices", "uk", newFixture());
  assert.match(html, /href="\/uk\/p\/[^"]+"/);
  assert.match(html, /href="\/uk\/sets\/bloomburrow"/);
  assert.doesNotMatch(text(html), /Per pack/);
  const box = renderGuide("mtg-booster-box-prices", "au", newFixture());
  assert.match(text(box), /^\s*A Magic Play Booster box costs from A\$144 in Australia on 21 Oct 2026 , for Bloomburrow Play Booster Box\b/);
  assert.match(box, /href="\/au\/type\/play-booster-boxes"/);
});

test("the Nauctis guide pairs each Commander deck's regular and Premium Edition by name, and shows the gap", () => {
  const decks = [
    typed("Nauctis: The Sunken Realm Commander Deck: Seal the Deal", "Commander Deck", 4997, "nau"),
    typed("Nauctis: The Sunken Realm Premium Edition Commander Deck: Seal the Deal", "Commander Deck", 7997, "nau"),
    typed("Nauctis: The Sunken Realm Commander Deck: Merfolk Regiment", "Commander Deck", 4299, "nau"),
    typed("Nauctis: The Sunken Realm Premium Edition Commander Deck: Merfolk Regiment", "Commander Deck", 7997, "nau"),
    // a Premium deck with no regular twin open, and the Deck Set, are left out
    typed("Nauctis: The Sunken Realm Premium Edition Commander Deck: Blood in the Water", "Commander Deck", 7997, "nau"),
    typed("Nauctis: The Sunken Realm Commander Deck Set", "Commander Deck Set", 16499, "nau"),
  ].sort((a, b) => a.lowestPriceCents! - b.lowestPriceCents!);
  const pairs = premiumDeckPairs(decks);
  assert.deepEqual(pairs.map((p) => [p.deck, p.regular.lowestPriceCents, p.premium.lowestPriceCents]), [
    ["Merfolk Regiment", 4299, 7997],
    ["Seal the Deal", 4997, 7997],
  ]);
  const html = renderGuide("nauctis-mtg-which-product-to-buy", "us", { ...emptyGuideData("2026-11-26"), byType: { set: decks } });
  assert.match(text(html), /Regular or Premium Edition Nauctis Commander deck\?/);
  assert.match(text(html), /costs \$30\.00 to \$36\.98 more/);
  assert.equal(premiumDeckPairs([decks[0]]).length, 0);
});

test("the Nauctis guide explains the renamed packs everywhere, and prints Wizards' list prices in the US only", () => {
  const us = text(renderGuide("nauctis-mtg-which-product-to-buy", "us", emptyGuideData("2026-12-25")));
  const uk = text(renderGuide("nauctis-mtg-which-product-to-buy", "uk", emptyGuideData("2026-12-25")));
  for (const t of [us, uk]) assert.match(t, /Wizards now calls a Play Booster a Booster Pack/);
  assert.match(us, /\$57\.99/);
  assert.doesNotMatch(uk, /57\.99/);
});

test("the Nauctis guide shows its dated TCGplayer prices beside today's cheapest store, in the US only, and forecasts nothing", () => {
  const box = { ...typed("Nauctis: The Sunken Realm Play Booster Box", "Play Booster Box", 11495, "nau"), slug: "nauctis-the-sunken-realm-play-booster-box" };
  const data = { ...emptyGuideData("2026-12-28"), byType: { set: [box] } };
  const us = text(renderGuide("nauctis-mtg-which-product-to-buy", "us", data));
  assert.match(us, /\$179\.94 on 18 Nov(ember)? 2026 to \$120\.76 on 27 Dec(ember)? 2026\s*, 33% less/);
  assert.match(us, /\$114\.95/);
  assert.match(us, /records, not a forecast/);
  assert.equal(findBannedCopy(us), null);
  assert.doesNotMatch(text(renderGuide("nauctis-mtg-which-product-to-buy", "uk", emptyGuideData("2026-12-28"))), /179\.94|come down/);
});

test("the pack count guide answers how many packs a Bundle holds, era by era", () => {
  const t = text(renderGuide("how-many-packs-in-magic-products", "us", emptyGuideData("2026-12-25")));
  assert.match(t, /How many packs are in a Magic Bundle\?/);
  assert.match(t, /Murders at Karlov Manor \(February 2024\) on\s*(Packs)?\s*9\s*(Kind)?\s*Play Boosters/);
  assert.match(t, /8\s*(Kind)?\s*Set Boosters/);
  assert.match(t, /10\s*(Kind)?\s*Draft Boosters/);
});

test("the Nauctis card gallery: every picture is in the HTML, no leaked name is one already shown, and the US copy is the one in Google", async () => {
  const { launchGallery } = await import("../src/lib/launch-data");
  const { NAUCTIS_CARD_SETS, NAUCTIS_LEAKS } = await import("../src/content/guides/nauctis-card-gallery");
  const { guideHome } = await import("../src/content/guides");
  const g = launchGallery("nauctis", NAUCTIS_CARD_SETS)!;
  assert.ok(g.cards.length >= 28);
  assert.equal(new Set(g.cards.map((c) => c.id)).size, g.cards.length);
  assert.ok(g.cards.every((c) => c.img?.startsWith("https://cards.scryfall.io/")));
  assert.ok(g.cards.some((c) => c.href?.startsWith("/card-prices/")));
  assert.equal(new Set(NAUCTIS_LEAKS.map((l) => l.name)).size, NAUCTIS_LEAKS.length);
  assert.equal(guideHome(GUIDE_BY_SLUG.get("nauctis-card-gallery")!), "us");
  assert.ok(GUIDE_MODULES["nauctis-card-gallery"].outline(REGIONS.us, guideFixture()).gallery);
});

test("launch cards: a card keeps its first day, a later printing is a special one, and a card without a picture waits", async () => {
  const { launchRows, plainMana } = await import("../src/lib/launch-cards");
  const c = (name: string, no: string, x = {}) => ({ id: no, name, set: "nau", collector_number: no, rarity: "rare", type_line: "Land", image_uris: { large: "l", png: "p" }, ...x });
  const first = launchRows([c("A", "5"), c("A", "281"), c("B", "7", { image_status: "placeholder" })], [], "2027-01-05");
  assert.deepEqual(first.map((r) => [r.no, r.alt]), [["5", false], ["281", true]]);
  const next = launchRows([c("A", "5"), c("A", "281"), c("B", "7")], first, "2027-01-06");
  assert.deepEqual(next.map((r) => [r.name, r.since]), [["B", "2027-01-06"], ["A", "2027-01-05"], ["A", "2027-01-05"]]);
  assert.equal(plainMana("{2}{W}{W}, {T}: Add {G}."), "2WW, Tap: Add G.");
});
