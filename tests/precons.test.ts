// Commander decks opened (lib/precons.ts, scripts/precon-decks.ts, scripts/precon-values.ts; owner 2027-01-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { deckFromJson, preconsFresh, preconValue, type PreconFile, type PreconValuesFile } from "../src/lib/precons";

const card = (id: string | undefined, count: number, more = {}) => ({ count, identifiers: id ? { tcgplayerProductId: id } : {}, ...more });

test("a deck is kept by ids only: 100 cards, and a sealed box we can name", () => {
  const boxes = new Map([["u1", 555]]);
  const d = { name: "Test", releaseDate: "2026-01-01", sealedProductUuids: ["u1", "u2"], commander: [card("1", 1, { isFoil: true })], mainBoard: [card("2", 60), card("2", 30), card(undefined, 9)] };
  assert.deepEqual(deckFromJson("Test_X", d, boxes), { file: "Test_X", name: "Test", released: "2026-01-01", box: [555], cards: [[1, 1, 1], [2, 90, 0]], miss: 9 });
  assert.equal(deckFromJson("x", { ...d, sealedProductUuids: ["u2"] }, boxes), null);
  assert.equal(deckFromJson("x", { ...d, commander: [] }, boxes), null);
});

test("value: the finish in the box, cards under US$1 count as nothing, too many gaps and there is no total", () => {
  const rows = new Map([[1, { n: "A", set: "s", s: "a", p: [100, 700, null] as [number, number, null] }], [2, { n: "B", set: "s", s: "b", p: [99, null, null] as [number, null, null] }], [3, { n: "C", set: "s", s: "c", p: [150, null, null] as [number, null, null] }]]);
  const deck = { file: "f", name: "F", released: null, box: [9], cards: [[1, 1, 1], [2, 90, 0], [3, 2, 0], [4, 5, 0]] as [number, number, 0 | 1 | 2][], miss: 0 };
  const v = preconValue(deck, (id) => rows.get(id))!;
  assert.deepEqual([v.value, v.cards, v.all, v.unpriced], [1000, 3, 9910, 5]);
  assert.deepEqual(v.top.map((t) => t.n), ["A", "C", "B"]);
  assert.equal(preconValue({ ...deck, miss: 1 }, (id) => rows.get(id)), null);
  const t = Date.parse("2027-01-05T00:00:00Z");
  assert.ok(preconsFresh("2027-01-02T00:00:00Z", t) && !preconsFresh("2026-12-31T00:00:00Z", t) && !preconsFresh("", t));
});

test("the committed files: over 150 decks of 100 cards, each sealed box in one deck only, sane values", () => {
  const { decks } = JSON.parse(fs.readFileSync("data/precons/decks.json", "utf8")) as PreconFile;
  assert.ok(decks.length >= 150);
  const boxes = decks.flatMap((d) => d.box);
  assert.equal(new Set(boxes).size, boxes.length);
  for (const d of decks) assert.equal(d.cards.reduce((n, x) => n + x[1], d.miss), 100, d.file);
  const v = JSON.parse(fs.readFileSync("data/precons/values.json", "utf8")) as PreconValuesFile;
  for (const d of v.decks) assert.ok(d.value > 0 && d.value <= d.all && d.top.length > 0, d.file);
});

test("the daily job writes and commits the values, and never stops the card commit", () => {
  const yml = fs.readFileSync(".github/workflows/card-prices.yml", "utf8");
  assert.match(yml, /continue-on-error: true\n\s+run: npx tsx scripts\/precon-values\.ts/);
  assert.match(yml, /git add -A [^\n]*data\/precons/);
  assert.match(fs.readFileSync("next.config.js", "utf8"), /\.\/data\/precons\/values\.json/);
});
