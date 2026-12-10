// Owner, 2026-12-10: "the TCG banner ad prices are in usd but must change [with the] region switch". TCGplayer's ad tiles (rails,
// inline block, phone strips, dock) show the visitor's own currency, converted from TCGplayer's US$ at the import's day rate, marked ≈.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tcgAdConverted, tcgAdPrice } from "../src/lib/ad-price";
import { phoneTcgTiles } from "../src/components/InlineAds";

const fx = { USD: 1, AUD: 1.5, GBP: 0.8, CAD: 1.4, EUR: 0.9, NZD: 1.7, SGD: 1.3 };

test("the US sees TCGplayer's own US$ price, unmarked", () => {
  assert.equal(tcgAdPrice(12345, "us", fx), "$123.45");
  assert.equal(tcgAdConverted("us", fx), false);
});

test("every other region sees its own currency, converted and marked ≈", () => {
  assert.equal(tcgAdPrice(10000, "au", fx), "≈A$150");
  assert.equal(tcgAdPrice(10050, "uk", fx), "≈£80.40");
  assert.equal(tcgAdPrice(10050, "ca", fx), "≈C$140.70");
  assert.match(tcgAdPrice(10050, "eu", fx), /^≈€90\.45$|^≈90\.45 €$/);
  assert.equal(tcgAdPrice(10050, "nz", fx), "≈NZ$170.85");
  assert.equal(tcgAdPrice(10050, "sg", fx), "≈S$130.65");
  assert.equal(tcgAdConverted("au", fx), true);
});

test("without a rate the tile keeps the real US$ price, labelled US$", () => {
  assert.equal(tcgAdPrice(12345, "au", undefined), "US$123.45");
  assert.equal(tcgAdPrice(12345, "au", { USD: 1 }), "US$123.45");
});

test("the phone strip's tiles follow the region", () => {
  const t = { slug: "a", name: "Box", imageUrl: "https://x/i.jpg", priceCents: 10000, url: "https://www.tcgplayer.com/product/1", fx };
  assert.equal(phoneTcgTiles([t, { ...t, slug: "b" }], "au")[0].price, "≈A$150");
  assert.equal(phoneTcgTiles([t, { ...t, slug: "b" }], "us")[0].price, "$100");
});

test("no TCGplayer ad says its prices are in US$ any more", () => {
  for (const f of ["InlineAds", "GutterAds", "SideAds", "PhoneTopAd"]) {
    const s = readFileSync(`src/components/${f}.tsx`, "utf8");
    assert.ok(!/prices are in US\$|prices in US\$|· US\$</.test(s), f);
    assert.ok(!/`US\$\{money\(/.test(s), f);
  }
});
