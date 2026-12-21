import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JsonArraySplitter, buylistFresh, conditionCents, conditionTier, matchCk, payout, sortBuyRows, type BuyCard, type BuyRow, type CkRow } from "../src/lib/buylist";

const cards = new Map<number, BuyCard>([[500, { set: "foundations", slug: "sheoldred-1", p: { Normal: 8000, Foil: 9000 } }]]);
const tcg = new Map([["sf-1", 500]]);
const row = (o: Partial<CkRow>): CkRow => ({ name: "Sheoldred", is_foil: "false", price_buy: "52.00", qty_buying: 8, scryfall_id: "sf-1", ...o });

test("a Card Kingdom row reaches a card only through Scryfall id -> TCGplayer id", () => {
  assert.deepEqual(matchCk(row({}), tcg, cards), { set: "foundations", slug: "sheoldred-1", row: ["ck", "Normal", 5200, 8] });
  assert.deepEqual(matchCk(row({ is_foil: "true", price_buy: "60" }), tcg, cards), { set: "foundations", slug: "sheoldred-1", row: ["ck", "Foil", 6000, 8] });
  assert.deepEqual(matchCk(row({ scryfall_id: null }), tcg, cards), { refuse: "no-scryfall" });
  assert.deepEqual(matchCk(row({ scryfall_id: "other" }), tcg, cards), { refuse: "no-tcg-id" });
});

test("rules only refuse: not buying, other finishes, out of band, cheap cards", () => {
  assert.deepEqual(matchCk(row({ qty_buying: 0 }), tcg, cards), { refuse: "not-buying" });
  assert.deepEqual(matchCk(row({ variation: "Etched Foil" }), tcg, cards), { refuse: "finish" });
  assert.deepEqual(matchCk(row({ price_buy: "120" }), tcg, cards), { refuse: "out-of-band" });
  assert.deepEqual(matchCk(row({ price_buy: "5" }), tcg, cards), { refuse: "out-of-band" });
  const cheap = new Map<number, BuyCard>([[500, { set: "x", slug: "y", p: { Normal: 80 } }]]);
  assert.deepEqual(matchCk(row({ price_buy: "0.40" }), tcg, cheap), { refuse: "cheap-card" });
});

test("one row per printing, highest first", () => {
  const rows: BuyRow[] = [["ck", "Normal", 100, 1], ["ck", "Normal", 300, 2], ["ck", "Foil", 200, 1]];
  assert.deepEqual(sortBuyRows(rows), [["ck", "Normal", 300, 2], ["ck", "Foil", 200, 1]]);
});

test("Card Kingdom's condition table, read 2026-12-21", () => {
  assert.equal(conditionTier(1499, "Normal", "Foundations"), "under15");
  assert.equal(conditionTier(1500, "Normal", "Foundations"), "under25");
  assert.equal(conditionTier(2500, "Normal", "Foundations"), "under100");
  assert.equal(conditionTier(10000, "Normal", "Foundations"), "over100");
  assert.equal(conditionTier(10000, "Foil", "Foundations"), "foil");
  assert.equal(conditionTier(500, "Normal", "Limited Edition Beta"), "power");
  assert.equal(conditionTier(500, "Normal", "Unlimited Edition"), "power");
  assert.equal(conditionCents(1000, "NM", "Normal", "X"), 1000);
  assert.equal(conditionCents(1000, "EX", "Normal", "X"), 800);
  assert.equal(conditionCents(1000, "VG", "Normal", "X"), 700);
  assert.equal(conditionCents(1000, "G", "Normal", "X"), 500);
  assert.equal(conditionCents(20000, "G", "Normal", "X"), 14000);
  assert.equal(conditionCents(1000, "VG", "Foil", "X"), 500);
});

test("payout: credit bonus on the whole order, postage subtracted, copies capped at what Card Kingdom wants", () => {
  const base = { nmCents: 5200, cond: "NM" as const, printing: "Normal" as const, setName: "Foundations", wanted: 3, postageCents: 0 };
  assert.deepEqual(payout({ ...base, copies: 2, credit: false }), { copies: 2, grossCents: 10400, netCents: 10400 });
  assert.deepEqual(payout({ ...base, copies: 2, credit: true }), { copies: 2, grossCents: 13520, netCents: 13520 });
  assert.deepEqual(payout({ ...base, copies: 9, credit: false, postageCents: 500 }), { copies: 3, grossCents: 15600, netCents: 15100 });
  assert.equal(payout({ ...base, copies: 1, credit: false, postageCents: 99999 }).netCents, 0);
});

test("a buylist older than 72 hours is not shown", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  assert.equal(buylistFresh("2026-12-20T16:30:00Z", now), true);
  assert.equal(buylistFresh("2026-12-18T11:00:00Z", now), false);
  assert.equal(buylistFresh("", now), false);
});

test("the splitter yields each top-level object across chunk boundaries", () => {
  const got: string[] = [];
  const s = new JsonArraySplitter((t) => got.push(t));
  s.push('[{"id":"a","x":"}{"},{"id"');
  s.push(':"b"}]');
  assert.deepEqual(got.map((t) => JSON.parse(t).id), ["a", "b"]);
});

test("the script finds Scryfall's file through the bulk-data LIST (the old /bulk-data/default-cards read never ran)", () => {
  const src = readFileSync("scripts/buylist.ts", "utf8");
  assert.match(src, /api\.scryfall\.com\/bulk-data"/);
  assert.match(src, /type === "default_cards"/);
  assert.match(src, /jsonl_download_uri/);
  assert.doesNotMatch(src, /fetch\("https:\/\/api\.scryfall\.com\/bulk-data\/default-cards/);
});

test("wiring: card page block, traced files, daily step, freshness alarm, unpaid nofollow link", () => {
  const page = readFileSync("src/app/(site)/card-prices/[set]/[card]/page.tsx", "utf8");
  assert.match(page, /buyRowsFor\(set\.slug, c\.s\)/);
  assert.match(page, /<SellCalculator /);
  assert.match(readFileSync("next.config.js", "utf8"), /\.\/data\/buylist\/\*\*\/\*\.json/);
  const wf = readFileSync(".github/workflows/card-prices.yml", "utf8");
  assert.match(wf, /npx tsx scripts\/buylist\.ts/);
  assert.match(wf, /git add -A data\/cards data\/card-history data\/buylist/);
  assert.match(readFileSync(".github/workflows/freshness.yml", "utf8"), /NEVER had a good read/);
  const ui = readFileSync("src/components/SellCalculator.tsx", "utf8");
  assert.match(ui, /rel="nofollow noopener"/);
  assert.doesNotMatch(ui, /sponsored|affiliate/i);
});
