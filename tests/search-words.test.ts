// What visitors type for a product in words its page does not say, what the box shows when no sealed product has every word (the
// closest ones, the single cards of that name, the United States), and what the pages say then. Every product name below is one of
// this site's own on 22 December 2026. The words themselves are in lib/search-words.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ProductCardData } from "../src/lib/data";
import { cardSearchHref, type CardHit } from "../src/lib/index-client";
import { findProducts, rankSearch, searchCards, searchHref, searchOptions, suggestQuery } from "../src/lib/search-index";
import { ABROAD } from "../src/lib/use-abroad";

const card = (name: string, productType: string, setCode: string | null = null, o: Partial<ProductCardData> = {}): ProductCardData => ({
  slug: name.toLowerCase().replace(/\W+/g, "-"), name, productType, setCode, imageUrl: null, lowestPriceCents: 5000, inStockStores: 3, listedStores: 3,
  marketplaceOpen: false, medianOpenCents: null, releaseDate: null, ...o,
});
const MARKET = [
  card("Secrets of Strixhaven Play Booster Box", "Play Booster Box", "sos"),
  card("Lorwyn Eclipsed Play Booster Box", "Play Booster Box", "ecl"),
  card("Lorwyn Eclipsed Bundle", "Bundle", "ecl"),
  card("Avatar: The Last Airbender Play Booster Box", "Play Booster Box", "tla"),
  card("Teenage Mutant Ninja Turtles Play Booster Box", "Play Booster Box", "tmt"),
  card("Marvel's Spider-Man Play Booster Box", "Play Booster Box", "spm"),
  card("Edge of Eternities Play Booster Box", "Play Booster Box", "eoe"),
  card("Edge of Eternities Collector Booster Box", "Collector Booster Box", "eoe"),
  card("Final Fantasy Play Booster Box", "Play Booster Box", "fin"),
  card("Final Fantasy Collector Booster Box", "Collector Booster Box", "fin"),
  card("FINAL FANTASY - Chocobo Bundle", "Special Bundle", "fin"),
  card("Final Fantasy Commander Deck - Limit Break", "Commander Deck", "fin"),
  card("Final Fantasy Commander Deck - Revival Trance", "Commander Deck", "fin"),
  card("Tarkir: Dragonstorm Play Booster Box", "Play Booster Box", "tdm"),
  card("Tarkir: Dragonstorm Commander Deck - Mardu Surge", "Commander Deck", "tdm"),
  card("Bloomburrow Play Booster Box", "Play Booster Box", "blb"),
  card("Bloomburrow - Starter Kit", "Starter Kit", "blb"),
  card("Bloomburrow Commander Deck - Squirreled Away", "Commander Deck", "blb"),
  card("Assassin's Creed Bundle", "Bundle", "acr"),
  card("The Lost Caverns of Ixalan Gift Bundle", "Gift Bundle", "lci"),
  card("Doctor Who - Paradox Power Commander Deck", "Commander Deck", "who"),
  card("The Lord of the Rings: Tales of Middle-earth Gift Bundle", "Gift Bundle", "ltr"),
  card("Commander Legends: Battle for Baldur's Gate Draft Booster Box", "Draft Booster Box", "clb"),
  card("Warhammer 40,000 - Necron Dynasties Commander Deck", "Commander Deck", "40k"),
  card("From the Vault: Dragons", "Collection"),
  card("Secret Lair Drop: Secret Lair x Dungeons & Dragons: Karlach's Rage - Non-Foil Edition", "Secret Lair Drop"),
];
const names = (q: string) => searchCards(MARKET, q).map((p) => p.name);
const closest = (q: string) => {
  const r = rankSearch(MARKET, q);
  assert.equal(r.total, 0, `${q}: never counted as found`);
  assert.equal(r.products.length, 0);
  return r.closest.map((p) => p.name);
};

test("another name for a set", () => {
  assert.deepEqual(names("lotr gift bundle"), ["The Lord of the Rings: Tales of Middle-earth Gift Bundle"]);
  assert.deepEqual(names("tmnt"), ["Teenage Mutant Ninja Turtles Play Booster Box"]);
  assert.deepEqual(names("atla play booster box"), ["Avatar: The Last Airbender Play Booster Box"]);
  assert.deepEqual(names("dr who commander deck"), ["Doctor Who - Paradox Power Commander Deck"]);
  assert.deepEqual(names("ff collector booster box"), ["Final Fantasy Collector Booster Box"]);
  assert.deepEqual(names("d&d draft booster box"), ["Commander Legends: Battle for Baldur's Gate Draft Booster Box"]);
  assert.deepEqual(names("dungeons and dragons secret lair"), ["Secret Lair Drop: Secret Lair x Dungeons & Dragons: Karlach's Rage - Non-Foil Edition"]);
  assert.deepEqual(names("spiderman play booster box"), ["Marvel's Spider-Man Play Booster Box"]);
  assert.deepEqual(names("universes beyond bundle").sort(), ["Assassin's Creed Bundle", "FINAL FANTASY - Chocobo Bundle", "The Lord of the Rings: Tales of Middle-earth Gift Bundle"]);
});

test("another name for a kind of product, and for one product", () => {
  assert.deepEqual(names("lorwyn eclipsed fat pack"), ["Lorwyn Eclipsed Bundle"]);
  assert.deepEqual(names("bloomburrow preconstructed deck"), ["Bloomburrow Commander Deck - Squirreled Away"]);
  assert.deepEqual(names("ff7 commander deck"), ["Final Fantasy Commander Deck - Limit Break"]);
  assert.deepEqual(names("final fantasy vi precon"), ["Final Fantasy Commander Deck - Revival Trance"]);
  assert.deepEqual(names("ftv dragons"), ["From the Vault: Dragons"]);
  assert.deepEqual(names("warhammer 40000 necron"), names("warhammer 40,000 necron"));
  assert.deepEqual(names("warhammer 40k necron"), ["Warhammer 40,000 - Necron Dynasties Commander Deck"]);
});

test("a name's own punctuation never hides it", () => {
  for (const q of ["assassins creed", "assassin's creed", "assassin creed bundle"]) assert.deepEqual(names(q), ["Assassin's Creed Bundle"], q);
  assert.deepEqual(names("middle earth gift bundle"), ["The Lord of the Rings: Tales of Middle-earth Gift Bundle"]);
});

test("words that name no product are left out only when nothing has them", () => {
  assert.equal(names("cheap play booster box").length, names("play booster box").length);
  assert.deepEqual(names("factory sealed bloomburrow play booster box"), ["Bloomburrow Play Booster Box"]);
  assert.equal(suggestQuery(MARKET, "cheap play booster box"), null, "nothing was corrected");
  assert.equal(names("secret")[0], "Secret Lair Drop: Secret Lair x Dungeons & Dragons: Karlach's Rage - Non-Foil Edition", "Secret Lair, not the Secrets of Strixhaven");
  assert.equal(names("secrets")[0], "Secrets of Strixhaven Play Booster Box");
  for (const q of ["magic cards", "mtg", "in stock"]) assert.equal(names(q).length, MARKET.length, `"${q}" names no product: every product`);
});

test("a year no product has is left out, and a product of another year is never shown as found", () => {
  const sets = [card("Core Set 2020 Draft Booster Box", "Draft Booster Box"), card("Core Set 2021 Draft Booster Box", "Draft Booster Box"), ...MARKET];
  assert.deepEqual(searchCards(sets, "core set 2020 draft booster box").map((p) => p.name), ["Core Set 2020 Draft Booster Box"]);
  assert.deepEqual(searchCards(sets, "core set 2022 draft booster box"), []);
  assert.deepEqual(names("lorwyn eclipsed bundle 2026"), ["Lorwyn Eclipsed Bundle"]);
});

test("a wrong letter or a missing space", () => {
  assert.equal(suggestQuery(MARKET, "boosterbox"), "booster box");
  assert.equal(suggestQuery(MARKET, "booster bix"), "booster box");
  assert.deepEqual(names("bloomburow starter kit"), ["Bloomburrow - Starter Kit"]);
  assert.deepEqual(names("secretlair"), ["Secret Lair Drop: Secret Lair x Dungeons & Dragons: Karlach's Rage - Non-Foil Edition"]);
  assert.equal(names("play booster box 37").length, 0, "a figure is never a typo");
});

test("nothing has every word: the closest products, never counted as found", () => {
  assert.equal(closest("chocobo booster box")[0], "FINAL FANTASY - Chocobo Bundle", "a rare word counts for more than two common ones");
  assert.equal(closest("lord of the rings gift box")[0], "The Lord of the Rings: Tales of Middle-earth Gift Bundle");
  assert.ok(closest("edge of eternites draft box")[0].startsWith("Edge of Eternities"), "the set is read though a letter of it is missing");
  assert.equal(closest("bloomburow commander deck racoons")[0], "Bloomburrow Commander Deck - Squirreled Away", "…also beside a word nothing here has");
  assert.deepEqual(closest("black lotus"), [], "no word any of them has: nothing is close");
  assert.deepEqual(findProducts(MARKET, "bloomburrow play booster box").closest, [], "a search that finds something has no such list");
});

const HIT: CardHit = { set: "commander-masters", setName: "Commander Masters", s: "sol-ring", n: "Sol Ring", no: "410", v: 199, id: 507654 };

test("the list's options: the closest or the single cards, then the United States, then the full page", () => {
  const q = "bloomburrow collector booster box";
  const near = rankSearch(MARKET, q, 8);
  const opts = searchOptions("sg", q, { products: near.closest.slice(0, 2), total: 0, more: true }, [], { region: ABROAD, total: 1 });
  assert.deepEqual(opts.map((o) => o.kind), ["product", "product", "abroad", "all"]);
  assert.equal(opts[0].href, `/sg/p/${near.closest[0].slug}`, "a product of the visitor's own region");
  assert.equal(opts[2].href, searchHref("us", q));
  assert.equal(opts[3].kind === "all" && opts[3].label, "See more of the closest");
  for (const total of [0, null]) assert.deepEqual(searchOptions("sg", "zzz", { products: [], total: 0 }, [], { region: ABROAD, total }).map((o) => o.kind), ["all"], "none there, or not known yet: no row");

  const cards = searchOptions("us", "sol ring", { products: [], total: 0 }, [HIT]);
  assert.deepEqual(cards.map((o) => o.kind), ["card", "cards"], "only single cards match: the last row is the card search, not an empty product list");
  assert.equal(cards[1].href, cardSearchHref("sol ring"));
  assert.equal(cards[1].href, "/card-prices/search?q=sol%20ring");
  assert.deepEqual(searchOptions("us", "bloomburrow", rankSearch(MARKET, "bloomburrow", 1), [HIT]).map((o) => o.kind), ["product", "card", "all"], "a product found: the full list stays last");
});

test("the pages say what they show, and look abroad only after a miss outside the United States", () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const box = read("components/SearchBox.tsx");
  assert.match(box, /No exact match for &ldquo;<b className="text-ink">\{term\}<\/b>&rdquo; in \{REGIONS\[region\]\.inName\}\. The closest:/);
  assert.match(box, /Single cards that do:/);
  const grid = read("components/BrowseGrid.tsx");
  assert.match(grid, /The closest:/);
  assert.match(grid, /const missed = !!ready && !!search && !search\.products\.length;/, "over the region's whole list, never the page's 48 rows");
  const abroad = read("lib/use-abroad.ts");
  assert.match(abroad, /miss && region !== ABROAD \? term : ""/);
  for (const f of ["lib/use-abroad.ts", "lib/use-card-count.ts"]) assert.doesNotMatch(read(f), /from "\.\/search-index"/, `${f}: the ranking is loaded on demand, the header's box is on every page`);
  for (const f of ["components/tools/ValueChecker.tsx", "components/tools/LinkChecker.tsx", "components/basket/BasketSearch.tsx"]) assert.match(read(f), /The closest:/, f);
  const privacy = read("app/(site)/privacy/page.tsx");
  assert.match(privacy, /When a search finds nothing/);
});
