// Every Commander deck's cards at today's prices (lib/precons.ts): data/precons/decks.json × data/cards/ → data/precons/values.json,
// small enough for every page. Runs after the card import in card-prices.yml; no network.
import fs from "node:fs";
import path from "node:path";
import { readSet, readSets } from "../src/lib/cards";
import { preconValue, type PreconCardRow, type PreconFile, type PreconValuesFile } from "../src/lib/precons";

const DIR = path.join(process.cwd(), "data", "precons");
const { decks } = JSON.parse(fs.readFileSync(path.join(DIR, "decks.json"), "utf8")) as PreconFile;
const want = new Set(decks.flatMap((d) => d.cards.map((c) => c[0])));
const rows = new Map<number, PreconCardRow>();
const sets = readSets();
for (const set of sets.sets) for (const c of readSet(set.slug)) if (want.has(c.id)) rows.set(c.id, { n: c.n, set: set.slug, s: c.s, p: c.p });
const out: PreconValuesFile = { pricesAt: sets.generatedAt, decks: decks.flatMap((d) => preconValue(d, (id) => rows.get(id)) ?? []) };
if (out.decks.length < 100) throw new Error(`only ${out.decks.length} decks could be valued: nothing written`);
fs.writeFileSync(path.join(DIR, "values.json"), `{"pricesAt":${JSON.stringify(out.pricesAt)},"decks":[\n${out.decks.map((d) => JSON.stringify(d)).join(",\n")}\n]}\n`);
console.log(`${out.decks.length} of ${decks.length} decks valued at ${out.pricesAt}`);
