// The ranked guide (src/content/guides/ranked.ts and best-mtg-booster-boxes-to-buy.tsx, 2026-12-23): what is ranked and in which order,
// the second seller a very low price needs, the picks, whose price is named, the title that carries the country and the month of the
// last read of the prices, and the page as a reader sees it in every country.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GUIDE_BY_SLUG, GUIDES, guidePageTitle, guideTitleIn, rankedGuideFor } from "../src/content/guides";
import { emptyGuideData, type GuideData } from "../src/content/guides/data";
import { GUIDE_MODULES } from "../src/content/guides/modules";
import {
  bestFact,
  cardName,
  COLLECTOR,
  dearest,
  DRAFT,
  FEW_STORES,
  lowSlugs,
  MIN_STORES,
  namedSlugs,
  offTypical,
  PLAY,
  rankedPlan,
  rankedRows,
  secondPrice,
  sellerOf,
  type RankedInput,
} from "../src/content/guides/ranked";
import { partsText } from "../src/lib/answer-lines";
import { findBannedCopy } from "../src/lib/copy-rules";
import type { ProductCardData } from "../src/lib/data";
import { REGION_LIST, REGIONS, type Region } from "../src/lib/regions";
import { SET_BY_CODE } from "../src/lib/sets";
import { jsonLdBlocks, validateJsonLd } from "./helpers/jsonld";

(globalThis as unknown as { React: typeof React }).React = React; // the guide's JSX, under tsx's classic runtime

const TODAY = "2026-12-23";
const READ = "2026-12-23T01:36:00.000Z";
const card = (setCode: string, productType: string, cents: number | null, stores: number, more: Partial<ProductCardData> = {}): ProductCardData => ({
  slug: `${SET_BY_CODE.get(setCode)!.slug}-${productType.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  name: `${SET_BY_CODE.get(setCode)!.name} ${productType}`,
  productType,
  setCode,
  imageUrl: null,
  lowestPriceCents: cents,
  inStockStores: stores,
  listedStores: stores,
  marketplaceOpen: false,
  medianOpenCents: cents ? Math.round(cents * 1.2) : null,
  releaseDate: SET_BY_CODE.get(setCode)!.releaseDate,
  ...more,
});
const input = (cards: ProductCardData[], more: Partial<RankedInput> = {}): RankedInput => ({ cards, today: TODAY, ...more });
const slugs = (rows: readonly { p: ProductCardData }[]) => rows.map((x) => x.p.slug);
const pickOf = (d: RankedInput) => Object.fromEntries(rankedPlan(d).picks.map((k) => [k.key, k.x.p.slug]));

/** The US on 23 December 2026: its real booster boxes, prices and store counts. */
const US_PLAY = [
  card("msh", PLAY, 9500, 113, { marketplaceOpen: true }),
  card("dft", PLAY, 9900, 76, { marketplaceOpen: true }),
  card("ecl", PLAY, 10000, 102),
  card("trk", PLAY, 10495, 123),
  card("tmt", PLAY, 10499, 107),
  card("fra", PLAY, 10999, 104),
  card("spm", PLAY, 10999, 93),
  card("mkm", PLAY, 13000, 40),
  card("nau", PLAY, 11995, 22),
  card("mdd", PLAY, 12799, 10),
];
const US_COLLECTOR = [card("mid", COLLECTOR, 24500, 5), card("snc", COLLECTOR, 29900, 10), card("dft", COLLECTOR, 29998, 8), card("fra", COLLECTOR, 34250, 50), card("trk", COLLECTOR, 36999, 77)];
const US_DRAFT = [card("snc", DRAFT, 12995, 11), card("vow", DRAFT, 14995, 6)];
const US = [...US_PLAY, ...US_COLLECTOR, ...US_DRAFT];

test("each kind of box has its own list, cheapest per pack first; a tie goes to the one more stores have", () => {
  const plan = rankedPlan(input(US));
  assert.deepEqual(slugs(plan.play.rows), [
    "marvel-super-heroes-play-booster-box",
    "aetherdrift-play-booster-box",
    "lorwyn-eclipsed-play-booster-box",
    "star-trek-play-booster-box",
    "teenage-mutant-ninja-turtles-play-booster-box",
    // 36 packs at $130 are cheaper a pack than 30 at $109.99.
    "murders-at-karlov-manor-play-booster-box",
    "reality-fracture-play-booster-box",
    "marvels-spider-man-play-booster-box",
  ]);
  assert.deepEqual([plan.play.rows[0].packs, plan.play.rows[5].packs, plan.collector.rows[0].packs, plan.draft.rows[0].packs], [30, 36, 12, 36]);
  assert.equal(plan.collector.rows[0].p.slug, "innistrad-midnight-hunt-collector-booster-box");
  assert.ok(!plan.play.rows.some((x) => x.p.productType !== PLAY), "a Collector Booster box is never measured against a Play Booster box");
  // A pre-order is never ranked against a box you can have now; the next set comes first among them.
  assert.deepEqual(slugs(plan.preorders), ["nauctis-the-sunken-realm-play-booster-box", "marvel-darkhold-destiny-play-booster-box"]);
});

test("one shop's odd price can't top the list; where few boxes of a kind reach five stores, three are enough", () => {
  const plan = rankedPlan(input([...US, card("blb", PLAY, 5000, 1)]));
  assert.equal(plan.play.need, MIN_STORES);
  assert.ok(!slugs(plan.play.rows).includes("bloomburrow-play-booster-box"));
  // Two kinds, two answers: eight Play Booster boxes reach five stores here, only five Collector Booster boxes do.
  assert.equal(plan.collector.need, FEW_STORES);
  assert.ok(slugs(rankedPlan(input([...US, card("tla", COLLECTOR, 20000, 3)])).collector.rows).includes("avatar-the-last-airbender-collector-booster-box"));
});

test("a price far under the middle store's counts only with a second seller beside it", () => {
  // Australia, 23 December 2026: Teenage Mutant Ninja Turtles at A$135 at one shop, the next at A$174.95, the middle one at A$244.99.
  const alone = card("tmt", PLAY, 13500, 34, { medianOpenCents: 24499 });
  assert.deepEqual(lowSlugs(input([alone])), [alone.slug], "the loader is asked who else sells it");
  assert.deepEqual(rankedPlan(input([alone])).play.rows, [], "not known yet: not ranked");
  assert.deepEqual(rankedPlan(input([alone], { second: { [alone.slug]: 17495 } })).play.rows, []);
  // Europe, the same day: €94.95 at one shop and €99.99 at the next, 63% of the middle store's €149.95. A real price, so it counts.
  const backed = card("tmt", PLAY, 9495, 33, { medianOpenCents: 14995 });
  assert.deepEqual(slugs(rankedPlan(input([backed], { second: { [backed.slug]: 9999 } })).play.rows), [backed.slug]);
  // A pre-order at such a price is held to the same rule, and a price near the middle one needs nobody.
  const early = card("nau", PLAY, 6000, 4, { medianOpenCents: 12000 });
  assert.deepEqual(rankedPlan(input([early])).preorders, []);
  assert.deepEqual(lowSlugs(input([card("ecl", PLAY, 10000, 102, { medianOpenCents: 12995 }), card("trk", PLAY, 5000, 2, { medianOpenCents: 12000 })])), []);
});

test("the second seller is another shop, not the first one's second listing", () => {
  assert.equal(secondPrice([{ store: "a", priceCents: 9495 }, { store: "a", priceCents: 9500 }, { store: "b", priceCents: 12000 }]), 12000);
  assert.equal(secondPrice([{ store: "a", priceCents: 9495 }]), null);
  assert.equal(secondPrice([]), null);
});

test("a product with no set, no known pack count or no price is not ranked, nor a set whose boosters hold far fewer cards", () => {
  assert.deepEqual(rankedRows([card("msh", PLAY, null, 9), card("msh", PLAY, 9500, 9, { setCode: null }), card("msh", "Bundle", 5000, 30)], PLAY, TODAY), []);
  assert.deepEqual(rankedRows([card("mat", COLLECTOR, 9900, 20), card("acr", COLLECTOR, 15000, 20)], COLLECTOR, TODAY), []);
});

test("the picks: each by its own rule, never the same box twice", () => {
  assert.deepEqual(pickOf(input(US)), {
    best: "marvel-super-heroes-play-booster-box",
    other: "aetherdrift-play-booster-box",
    newest: "star-trek-play-booster-box",
    collector: "innistrad-midnight-hunt-collector-booster-box",
    older: "streets-of-new-capenna-draft-booster-box",
    preorder: "nauctis-the-sunken-realm-play-booster-box",
  });
  // The best is one of Magic's own sets: the other kind of world is Universes Beyond, and there the newest set is that same box.
  const ca = pickOf(input([card("ecl", PLAY, 14499, 82), card("trk", PLAY, 14500, 103), card("fra", PLAY, 14899, 77)]));
  assert.deepEqual([ca.best, ca.other, ca.newest], ["lorwyn-eclipsed-play-booster-box", "star-trek-play-booster-box", undefined]);
  const seen = slugs(rankedPlan(input(US)).picks.map((k) => k.x));
  assert.equal(new Set(seen).size, seen.length);
  assert.deepEqual(rankedPlan(input([])).picks, []);
});

test("the pick far under its typical price: 8% or more, and not a likely wrong listing", () => {
  const fra = "reality-fracture-play-booster-box";
  assert.equal(pickOf(input(US, { typical: { [fra]: 12600 } })).under, fra);
  assert.equal(pickOf(input(US, { typical: { [fra]: 11500 } })).under, undefined, "4% is not a reason to buy");
  const odd = US.map((p) => (p.slug === fra ? { ...p, medianOpenCents: 16000 } : p));
  assert.equal(pickOf(input(odd, { typical: { [fra]: 12600 } })).under, undefined, "under three quarters of the middle store");
});

test("a store is named only when its price explains the lowest one; TCGplayer only in the US", () => {
  const [x] = rankedRows(US_PLAY.slice(1, 2), PLAY, TODAY);
  const at = (cents: number) => input([], { cheapestAt: { "aetherdrift-play-booster-box": { store: "Geekery Games", cents } } });
  assert.deepEqual(sellerOf(x, at(9900), "US"), { store: { name: "Geekery Games", cents: 9900 }, tcgplayer: false });
  assert.deepEqual(sellerOf(x, at(9995), "US"), { store: { name: "Geekery Games", cents: 9995 }, tcgplayer: true });
  assert.deepEqual(sellerOf(x, at(9995), "CA"), { store: null, tcgplayer: false });
  assert.deepEqual(sellerOf(x, input([]), "US"), { store: null, tcgplayer: false });
  assert.deepEqual(bestFact(x, at(9995), "US"), { name: "Aetherdrift", cents: 9900, perPack: 330, stores: 76, store: { name: "Geekery Games", cents: 9995 }, tcgplayer: true });
  const named = namedSlugs(rankedPlan(input(US)));
  assert.ok(named.length <= 12 && named.includes("nauctis-the-sunken-realm-play-booster-box") && named.includes("teenage-mutant-ninja-turtles-play-booster-box"));
});

test("prices away from typical: both kinds, 5% or more, furthest under first, furthest over last", () => {
  const typical = {
    "marvel-super-heroes-play-booster-box": 9500,
    "aetherdrift-play-booster-box": 9995,
    "reality-fracture-play-booster-box": 12500,
    "streets-of-new-capenna-collector-booster-box": 24999,
    "star-trek-collector-booster-box": 38999,
    "teenage-mutant-ninja-turtles-play-booster-box": 9999,
  };
  assert.deepEqual(
    offTypical(rankedPlan(input(US)), input(US, { typical })).map((o) => [o.x.p.slug, o.pct]),
    [
      ["reality-fracture-play-booster-box", -12],
      ["star-trek-collector-booster-box", -5],
      ["teenage-mutant-ninja-turtles-play-booster-box", 5],
      ["streets-of-new-capenna-collector-booster-box", 20],
    ],
  );
});

test("card names as people read them, each card once", () => {
  assert.equal(cardName("Captain Jean-Luc Picard (Showcase) (Surge Foil)"), "Captain Jean-Luc Picard (Showcase, Surge Foil)");
  assert.equal(cardName("Doctor Doom (Borderless) (0394)"), "Doctor Doom (Borderless)");
  assert.equal(cardName("Radiant Lotus"), "Radiant Lotus");
  const topCards = { dft: [{ n: "The Aetherspark (Serial Numbered)", v: 187500 }, { n: "The Aetherspark (Borderless)", v: 9000 }, { n: "Radiant Lotus (Showcase) (Fracture Foil)", v: 13900 }] };
  assert.deepEqual(dearest(input([], { topCards }), { code: "dft" }, 2), [
    { name: "The Aetherspark (Serial Numbered)", cents: 187500 },
    { name: "Radiant Lotus (Showcase, Fracture Foil)", cents: 13900 },
  ]);
});

const G = GUIDE_BY_SLUG.get("best-mtg-booster-boxes-to-buy")!;

test("the title names the country and the month the prices were read, and fits a <title>", () => {
  assert.equal(guidePageTitle(G, REGIONS.us, READ), "Best MTG Booster Boxes to Buy Right Now (December 2026)");
  assert.equal(guidePageTitle(G, REGIONS.uk, READ), "Best MTG Booster Boxes to Buy in the UK (December 2026)");
  assert.equal(guidePageTitle(G, REGIONS.nz, "2027-01-02T00:47:00.000Z"), "Best MTG Booster Boxes to Buy in New Zealand (January 2027)");
  assert.equal(guidePageTitle(G, REGIONS.us, null), G.title, "no read yet: no month");
  for (const r of REGION_LIST)
    for (const month of ["2026-09-10", "2027-02-10"]) {
      const t = guidePageTitle(G, r, `${month}T00:00:00.000Z`);
      assert.ok(t.length <= 65, `${t.length}: ${t}`);
      assert.match(t, /\((Sep|September|Feb|February) 202[67]\)$/);
    }
  // Every other guide keeps the title it has: no month, whatever the prices' date.
  assert.deepEqual(GUIDES.filter((g) => g.ranked).map((g) => g.slug), [G.slug]);
  const other = GUIDE_BY_SLUG.get("mtg-booster-box-prices")!;
  assert.equal(guidePageTitle(other, REGIONS.au, READ), guidePageTitle(other, REGIONS.au, null));
  assert.ok(guidePageTitle(other, REGIONS.au, READ).startsWith(guideTitleIn(other, REGIONS.au)));
});

test("a type's page links the guide that ranks it", () => {
  for (const t of ["play-booster-box", "collector-booster-box", "draft-booster-box"]) for (const r of REGION_LIST) assert.equal(rankedGuideFor(t, r.region)?.slug, G.slug, `${t} ${r.region}`);
  assert.equal(rankedGuideFor("bundle", "us"), null);
});

// ─── The page ──────────────────────────────────────────────────────────────────

const text = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
const usData = (more: Partial<GuideData> = {}): GuideData => ({
  ...emptyGuideData(TODAY, READ),
  cards: US,
  typical: { "marvel-super-heroes-play-booster-box": 9500, "reality-fracture-play-booster-box": 12500, "streets-of-new-capenna-collector-booster-box": 24999 },
  second: {},
  topCards: { msh: [{ n: "The Mind Stone (Borderless)", v: 152800 }, { n: "Doctor Doom (Borderless) (0394)", v: 18500 }] },
  cheapestAt: { "marvel-super-heroes-play-booster-box": { store: "4GS Games", cents: 9500 }, "aetherdrift-play-booster-box": { store: "Geekery Games", cents: 9995 }, "star-trek-play-booster-box": { store: "Geek & Co.", cents: 10495 } },
  ...more,
});
const page = (region: Region, data: GuideData) => renderToStaticMarkup(React.createElement(GUIDE_MODULES[G.slug].Body, { r: REGIONS[region], data }));

test("the page: the answer first, both rankings, the reasons, and only prices from the data", () => {
  const o = GUIDE_MODULES[G.slug].outline(REGIONS.us, usData());
  assert.equal(
    partsText(o.answer!),
    "Best Play Booster box in the US on 23 Dec 2026: Marvel Super Heroes, $95.00 at 4GS Games ($3.17 a pack, 113 stores). Next: Aetherdrift $99.00, Lorwyn Eclipsed $100. Best Collector Booster box: Innistrad: Midnight Hunt, $245.",
  );
  assert.deepEqual(o.sections.map((s) => s.id), ["picks", "ranking", "collector", "one-by-one", "which-one", "typical", "how-we-rank", "questions", "where-to-buy"]);
  assert.deepEqual(o.ranking!.map((p) => p.slug), slugs(rankedPlan(input(US)).play.rows), "the ItemList is the first table's ranking");
  const t = text(page("us", usData()));
  assert.match(t, /The lowest price per pack of the 8 Play Booster boxes that 5 or more US stores have in stock\./);
  assert.match(t, /\$99\.00 on TCGplayer, \$99\.95 at Geekery Games \(\$3\.30 a pack\)/);
  assert.match(t, /Its dearest cards are The Mind Stone \(Borderless\) at \$1,528 and Doctor Doom \(Borderless\) at \$185 on TCGplayer\./);
  assert.match(t, /\$104\.95 at Geek & Co\. That is \$3\.50 for each of its 30 packs/, "a shop whose name ends in a full stop ends the sentence with it");
  assert.match(t, /The lowest price per pack of the 2 older boxes that 3 or more US stores have in stock\./);
  assert.match(t, /March of the Machine: The Aftermath and Assassin's Creed are left out/);
});

test("a pick says when its box has been cheaper lately, and when it is the newest set as well", () => {
  // The UK, 23 December 2026: the top box costs £99.99 and its typical price over the last 30 days is £79.99.
  const uk = usData({ cards: [card("tmt", PLAY, 9999, 26), card("spm", PLAY, 9999, 20), card("dft", PLAY, 10995, 9), card("ltr", DRAFT, 28495, 3)], typical: { "teenage-mutant-ninja-turtles-play-booster-box": 7999 }, cheapestAt: {} });
  const t = text(page("uk", uk));
  assert.match(t, /Marvel's Spider-Man costs the same per pack, but fewer stores have it\. It is also the newest set here, out since 6 March 2026\. It has been cheaper lately: its 30-day typical price here is £79\.99\./);
  assert.match(t, /The only older box that 3 or more UK stores have in stock\./);
  // A few percent over is no news.
  assert.doesNotMatch(text(page("uk", { ...uk, typical: { "teenage-mutant-ninja-turtles-play-booster-box": 9500 } })), /cheaper lately/);
});

test("the page reads well in every country, with prices and without", () => {
  for (const r of REGION_LIST) {
    for (const data of [usData(), usData({ typical: {}, topCards: {}, cheapestAt: {}, cards: US.slice(0, 2) }), usData({ cards: [] }), emptyGuideData(TODAY, null)]) {
      const html = page(r.region, data);
      const t = text(html);
      assert.equal(findBannedCopy(t), null, `${r.region}: ${findBannedCopy(t)}`);
      assert.doesNotMatch(t, /\bexpected value\b|\bEV\b|\bpull rates?\b|\binvest|Pokémon|DexCompare|undefined|NaN|\bnull\b/i, r.region);
      for (const [, href] of html.matchAll(/href="(\/[^"]*)"/g)) assert.ok(href.startsWith(`/${r.region}/`) || href === "/card-prices", `${r.region}: ${href}`);
      const { docs, errors } = jsonLdBlocks(html);
      assert.deepEqual(errors, []);
      const faq = docs.find((d) => (d as { "@type"?: string })["@type"] === "FAQPage") as { mainEntity: { name: string }[] };
      assert.deepEqual(validateJsonLd(faq), []);
      for (const q of faq.mainEntity) assert.ok(t.includes(q.name), `"${q.name}" is on the page`);
    }
    const none = GUIDE_MODULES[G.slug].outline(r, emptyGuideData(TODAY, null));
    assert.deepEqual([none.answer, none.ranking], [[], []], "nothing in stock: no answer line and no list");
    assert.doesNotMatch(text(page(r.region, emptyGuideData(TODAY, null))).replace(/February 202[45]/g, ""), /\d\.\d\d/, "and no price");
  }
});
