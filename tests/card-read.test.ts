import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cardTitle, INDEX_HOLD_UNTIL, growthOn, type CardRow } from "../src/lib/cards";
import { cardRead, cheapestFinish, ordinal, times, type SameName } from "../src/lib/card-read";

// Card pages answer the buyer's next questions from the day's prices only, and the back-catalogue release to Google
// holds through the December 2026 core update (DECISIONS.md, 2026-12-07).

const row = (id: number, normal: number | null, foil: number | null = null, n = `Card ${id}`): CardRow => ({ id, s: `card-${id}`, n, no: String(id), r: "R", p: [normal, foil, null], ix: 1, since: "2026-11-17" });
const sr = (set: string, id: number, name: string, normal: number | null, foil: number | null = null): SameName => ({ set, s: `card-${id}`, no: String(id), id, n: name, p: [normal, foil, null] });

test("rank and median come from the set's priced cards only", () => {
  const set = [row(1, 5000), row(2, 1200), row(3, 300), row(4, 80), row(5, 20), row(6, null)];
  const r = cardRead(set[1], set, []);
  assert.equal(r.rank, 2);
  assert.equal(r.priced, 5);
  assert.equal(r.median, 300);
  assert.equal(cardRead(set[5], set, []).rank, null, "an unpriced card has no rank");
  assert.equal(cardRead(set[0], set.slice(0, 3), []).median, null, "under five priced cards: no median claimed");
});

test("the foil premium needs both finishes to have sold", () => {
  assert.equal(cardRead(row(1, 200, 500), [], []).foilRatio, 2.5);
  assert.equal(cardRead(row(1, 200, null), [], []).foilRatio, null);
  assert.equal(cardRead(row(1, null, 500), [], []).foilRatio, null);
});

test("printings: the same exact name, priced only, cheapest first, this one marked and never cut", () => {
  const c = row(7, 900, null, "Bedlam");
  const rows = [sr("set-a", 7, "Bedlam", 900), sr("set-b", 8, "Bedlam", 40), sr("set-c", 9, "Bedlam", null), sr("set-d", 10, "Bedlam Reveler", 10), sr("set-e", 11, "Bedlam", 300)];
  const r = cardRead(c, [c], rows);
  assert.deepEqual(r.printings.map((p) => p.id), [8, 11, 7]);
  assert.equal(r.printingCount, 3);
  assert.equal(r.cheaper?.id, 8);
  assert.equal(r.printings.find((p) => p.self)?.id, 7);
  const cut = cardRead(c, [c], rows, 2);
  assert.deepEqual(cut.printings.map((p) => p.id), [8, 7], "this printing replaces the last shown row");
});

test("a card with one printing shows no printings table, and the cheapest printing is never claimed against itself", () => {
  const c = row(7, 900, null, "Only Once");
  const r = cardRead(c, [c], [sr("set-a", 7, "Only Once", 900)]);
  assert.deepEqual(r.printings, []);
  assert.equal(r.cheaper, null);
  const cheapest = cardRead(row(8, 40, null, "Bedlam"), [], [sr("set-a", 7, "Bedlam", 900), sr("set-b", 8, "Bedlam", 40)]);
  assert.equal(cheapest.cheaper, null);
  assert.equal(cheapest.printings.length, 2);
});

test("a printing is compared by what one copy costs (its cheapest finish), never its foil headline", () => {
  // 7th Edition Bedlam: normal US$8.56, foil US$169.95. The List's copy at US$8.40 is cheaper by 16 cents, not by US$161.
  const c = row(7, 856, 16995, "Bedlam");
  const r = cardRead(c, [c], [sr("7ed", 7, "Bedlam", 856, 16995), sr("list", 8, "Bedlam", 840), sr("usg", 9, "Bedlam", null, 1057)]);
  assert.deepEqual(r.printings.map((p) => [p.id, p.v, p.f]), [[8, 840, 0], [7, 856, 0], [9, 1057, 1]]);
  assert.equal(r.cheaper?.v, 840);
  assert.deepEqual(cheapestFinish([null, null, null]), null);
});

test("wording helpers", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd", "111th"]);
  assert.equal(times(1.5), "1.5×");
  assert.equal(times(12.4), "12×");
});

test("the back-catalogue release to Google holds through the December 2026 core update, then resumes", () => {
  assert.equal(growthOn("2026-12-08", 500), 0);
  assert.equal(growthOn(INDEX_HOLD_UNTIL, 500), 500);
  assert.ok(INDEX_HOLD_UNTIL >= "2027-01-01", "long enough for the rollout and a settled week");
  assert.match(fs.readFileSync("scripts/card-import.ts", "utf8"), /growthOn\(day,/);
});

test("the card page draws its context below the buy rows, in server HTML", () => {
  const page = fs.readFileSync("src/app/(site)/card-prices/[set]/[card]/page.tsx", "utf8");
  assert.ok(page.indexOf('id="context"') > page.indexOf('placement="card-tcgplayer"'), "context after the buy rows");
  assert.ok(page.indexOf('id="printings"') > page.indexOf('id="context"'));
  assert.doesNotMatch(page, /^"use client"/);
});

test("a high foil price does not hide the normal finish, or vice versa", () => {
  const c = { ...row(174, 826, 16995, "Bedlam"), no: "174" };
  assert.deepEqual(cheapestFinish(c.p), [826, 0]);
  assert.deepEqual(cheapestFinish([800, 600, null]), [600, 1]);
  assert.match(cardTitle(c, { name: "7th Edition", abbr: "7ED" }), /Normal & Foil Prices/);
  assert.doesNotMatch(cardTitle(row(1, null, 900), { name: "Test", abbr: null }), /Normal/);
});
