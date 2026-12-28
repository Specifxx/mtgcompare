// "We found this cheaper" (lib/cheaper-find.ts, owner 2026-12-28): a real listing clearly under the cheapest shop, or nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHEAPER, cheaperFind, cheaperNote, findIsFresh, findLine, orderFinds, withFinds, type CheaperInput, type CheaperListing } from "../src/lib/cheaper-find";

const AT = "2026-12-28T06:00:00.000Z";
const NOW = Date.parse("2026-12-28T12:00:00.000Z");
const shop = (priceCents: number, storeName = "Shop A") => ({ storeName, priceCents, marketplace: false, lastSeen: AT });
const tcg = (priceCents: number) => ({ storeName: "TCGplayer", priceCents, marketplace: true, lastSeen: AT });
const ebay = (value: string, ship: CheaperListing["ship"] | null = { free: true }, currency = "USD") => ({ title: "Booster Box Sealed", price: { value, currency }, ship: ship ?? undefined, url: "https://www.ebay.com/itm/1?campid=5339155912" });
const input = (over: Partial<CheaperInput> = {}): CheaperInput => ({
  slug: "x-booster-box",
  name: "X Booster Box",
  imageUrl: null,
  currency: "USD",
  open: [shop(20000), shop(21000, "Shop B")],
  listings: [],
  fetchedAt: AT,
  floor: { value: 80, currency: "USD", bestMinCents: 15375 },
  packs: null,
  tcgHref: "https://tcgplayer.example/x",
  ...over,
});

test("an eBay listing clearly under the cheapest shop is a find, postage counted", () => {
  const f = cheaperFind(input({ listings: [ebay("165.00", { value: "5.00", currency: "USD" })] }))!;
  assert.deepEqual([f.venue, f.totalCents, f.postageCents, f.shopCents, f.shopName, f.savePct], ["ebay", 17000, 500, 20000, "Shop A", 15]);
  assert.equal(cheaperNote(f), "15% under the cheapest shop, postage included");
});

test("nothing is said for a small gap, hidden postage, another currency or no shop to compare with", () => {
  assert.equal(cheaperFind(input({ listings: [ebay("185.00")] })), null, "under 10%");
  assert.equal(cheaperFind(input({ listings: [ebay("165.00", { value: "20.00", currency: "USD" })] })), null, "postage eats the saving");
  assert.equal(cheaperFind(input({ listings: [ebay("165.00", null)] })), null, "postage not stated");
  assert.equal(cheaperFind(input({ listings: [ebay("165.00", { free: true }, "AUD")] })), null, "another currency");
  assert.equal(cheaperFind(input({ open: [tcg(20000)], listings: [ebay("165.00")] })), null, "no shop");
  assert.equal(cheaperFind(input({ open: [shop(20000)], listings: [ebay("165.00")] })), null, "one shop alone is no yardstick");
  assert.equal(cheaperFind(input({ open: [shop(1000), shop(1100)], floor: null, listings: [ebay("8.50")] })), null, "no price band, no claim");
});

test("a listing far under what shops ask is another product, not a bargain", () => {
  assert.equal(cheaperFind(input({ listings: [ebay("120.00")] })), null);
});

test("eBay must beat TCGplayer as well; TCGplayer can be the find itself", () => {
  const f = cheaperFind(input({ open: [tcg(16000), shop(20000), shop(21000)], listings: [ebay("165.00")] }))!;
  assert.deepEqual([f.venue, f.totalCents, f.savePct], ["tcgplayer", 16000, 20]);
  assert.equal(cheaperNote(f), "20% under the cheapest shop, before postage");
  assert.equal(cheaperFind(input({ open: [tcg(16500), shop(20000), shop(21000)], listings: [ebay("160.00")] }))?.venue, "ebay");
  assert.equal(cheaperFind(input({ open: [tcg(16000), shop(20000), shop(21000)], tcgHref: null })), null, "outside the US");
});

test("what this visitor opened comes first, then its sets, then the largest savings; never this page's product, never an old read", () => {
  const f = cheaperFind(input({ listings: [ebay("170.00")] }))!;
  const at = (slug: string, savePct: number, checkedAt = AT) => ({ ...f, slug, savePct, checkedAt });
  const old = new Date(NOW - CHEAPER.MAX_AGE_MS - 1).toISOString();
  assert.equal(findIsFresh({ checkedAt: old }, NOW), false);
  const list = [at("perfect-order-bundle", 30), at("surging-sparks-bundle", 12), at("surging-sparks-booster-box", 11), at("evolving-skies-booster-box", 40), at("obsidian-flames-case", 50, old)];
  const got = orderFinds(list, ["surging-sparks-booster-box"], "/us/p/perfect-order-bundle", NOW);
  assert.deepEqual(got.map((x) => [x.slug, x.why]), [["surging-sparks-booster-box", "opened"], ["surging-sparks-bundle", "set"], ["evolving-skies-booster-box", "popular"]]);
});

test("the request names a region and nothing the visitor opened (/privacy)", () => {
  const src = readFileSync("src/lib/cheaper-find.ts", "utf8");
  assert.deepEqual(src.match(/fetch\([^)]*\)/g), ["fetch(`/api/cheaper/${region}`)"]);
});

test("the panel opens with this visitor's finds, its usual suggestions after them, nothing twice", () => {
  const find = (slug: string, savePct: number) => ({ ...cheaperFind(input({ slug, listings: [ebay("165.00")] }))!, slug, savePct, imageUrl: "https://x.example/a.jpg", href: `https://e.example/${slug}` });
  const finds = [find("a-box", 40), find("b-box", 30), find("c-box", 20), find("foundations-play-box", 12)];
  const rest = [{ key: "a-box", href: "t1" }, { key: "ebay-9", href: "https://e.example/b-box" }, { key: "z-box", href: "t2" }];
  const tile = (f: { slug: string; href: string }) => ({ key: f.slug, href: f.href });
  const got = withFinds(orderFinds(finds, ["foundations-play-box"], "/us", NOW), rest, tile);
  assert.deepEqual(got.items.map((t) => t.key), ["foundations-play-box", "a-box", "b-box", "z-box"]);
  assert.equal(got.lead, "What you viewed, for less");
  assert.equal(withFinds(orderFinds(finds, [], "/us", NOW), rest, tile).lead, "Found under the shops' prices", "never claims a reason it does not have");
  assert.deepEqual(withFinds([], rest, tile), { items: rest });
  assert.deepEqual(findLine({ savePct: 15, postageCents: 0 }), { note: "15% under shops", ship: "shipped" });
  assert.equal(findLine({ savePct: 15, postageCents: null }).ship, "+ shipping");
});
