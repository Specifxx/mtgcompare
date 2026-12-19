import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import type { CardRow } from "../src/lib/cards";
import { buildReveals, byDay, revealSetsOf, revealsFor } from "../src/lib/reveals";

const row = (id: number, n: string, no: string, since: string, p: CardRow["p"] = [null, null, null]): CardRow => ({ id, s: `c-${id}`, n, no, r: "M", p, ix: 0, since });

test("reveal hub: newest first, then collector number; fresh counts the last 7 days; chase = dearest priced", () => {
  const rv = buildReveals(
    [
      { slug: "nau", name: "Nauctis", cards: [row(1, "A", "70", "2026-11-18", [4398, null, null]), row(2, "B", "5", "2026-12-16"), row(3, "C", "121", "2026-11-18", [2611, 3498, null])] },
      { slug: "nac", name: "Commander: Nauctis", cards: [row(4, "D", "2", "2026-12-16")] },
    ],
    "2026-12-19",
  );
  assert.deepEqual(rv.cards.map((c) => c.id), [4, 2, 1, 3]);
  assert.equal(rv.fresh, 2);
  assert.deepEqual(rv.chase.map((c) => [c.id, c.v]), [[1, 4398], [3, 3498]]);
  assert.equal(rv.latest, "2026-12-16");
  assert.deepEqual(byDay(rv.cards).map((g) => [g.day, g.cards.length]), [["2026-12-16", 2], ["2026-11-18", 2]]);
});

test("reveal hub: the main set by its sealed code, then its Commander decks; nothing for a set with no card set", () => {
  const all = [
    { slug: "nauctis-the-sunken-realm", name: "Nauctis: The Sunken Realm", sealed: "nau" },
    { slug: "commander-nauctis-the-sunken-realm", name: "Commander: Nauctis: The Sunken Realm", sealed: null },
    { slug: "other", name: "Other", sealed: "oth" },
  ];
  assert.deepEqual(revealSetsOf(all, "nau").map((s) => s.slug), ["nauctis-the-sunken-realm", "commander-nauctis-the-sunken-realm"]);
  assert.deepEqual(revealSetsOf(all, "xyz"), []);
});

test("reveal hub: the pre-order page draws it, and the set page links to it while the set is upcoming", () => {
  const pre = fs.readFileSync("src/app/[region]/preorders/[set]/page.tsx", "utf8");
  assert.match(pre, /pre \? revealsFor\(set\.code, today\) : null/);
  assert.match(pre, /<RevealHub /);
  const setPage = fs.readFileSync("src/app/[region]/sets/[set]/page.tsx", "utf8");
  assert.match(setPage, /#spoilers/);
});

test("reveal hub: reads the committed card files (smoke)", () => {
  // Whatever the day's data holds, a set code with no card set is null, never a throw.
  assert.equal(revealsFor("no-such-set", "2026-12-19"), null);
});
