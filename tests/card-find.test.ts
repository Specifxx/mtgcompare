import test from "node:test";
import assert from "node:assert/strict";
import { findSets, fixQuery, nameWords, setCodes, type FindSet } from "@/lib/card-find";

// What a search box understands besides a name: a set's name or code, and a mistyped word (owner, 2027-01-02). Made-up catalogue.
const set = (name: string, abbr: string | null, cards = 100, released = "2025-01-01"): FindSet => ({ slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, abbr, cards, released });
const SETS = [
  set("SV: Scarlet & Violet 151", "MEW"),
  set("SV03: Obsidian Flames", "OBF"),
  set("SV10: Destined Rivals", "DRI"),
  set("Bloomburrow", "BLB"),
  set("Bloomburrow: Extras", "BLX", 40, "2025-02-01"),
  set("Empty Set", "EMP", 0),
  ...["One", "Two", "Three", "Four"].map((n) => set(`Promos ${n}`, "PR")),
];
const names = (q: string, n = 2) => findSets(SETS, q, n).map((s) => s.name);

test("a set is found by its name, its name with the usual words round it, and its code", () => {
  assert.equal(names("obsidian flames")[0], "Obsidian Flames");
  assert.equal(names("Obsidian Flames card list")[0], "Obsidian Flames");
  assert.equal(names("obf")[0], "Obsidian Flames");
  assert.equal(names("SV03")[0], "Obsidian Flames");
  assert.equal(names("sv3")[0], "Obsidian Flames");
  assert.deepEqual(names("bloomburrow"), ["Bloomburrow", "Bloomburrow: Extras"]);
  assert.equal(findSets(SETS, "bloomburrow")[0].exact, true);
});

test("\"151\" is the set people call 151", () => {
  const [hit] = findSets(SETS, "151");
  assert.match(hit.name, /151$/);
  assert.equal(hit.exact, true);
});

test("no set for a word of no set, an empty set, or a code half a dozen promo sets share", () => {
  assert.deepEqual(names("charizard"), []);
  assert.deepEqual(names("emp"), []);
  assert.deepEqual(names("pr", 9), []);
  assert.deepEqual(names(""), []);
});

test("a code in front of a name counts only when it names one set", () => {
  assert.deepEqual(setCodes({ name: "SV03: Obsidian Flames", abbr: "OBF" }), ["obf", "sv3"]);
  assert.deepEqual(setCodes({ name: "SV: Scarlet & Violet 151", abbr: "MEW" }), ["mew"]);
});

test("a mistyped word is put right, and a right one, a short one or a number is left alone", () => {
  const words = nameWords(["Charizard ex", "Charizard V", "Charmander", "Sheoldred, the Apocalypse"]);
  assert.equal(fixQuery(words, "charzard 4/102"), "charizard 4/102");
  assert.equal(fixQuery(words, "sheolred"), "sheoldred");
  assert.equal(fixQuery(words, "charizard"), null);
  assert.equal(fixQuery(words, "mew 151"), null);
  assert.equal(fixQuery(words, "zzzzzzzz"), null);
});
