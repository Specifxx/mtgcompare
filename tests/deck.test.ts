// The deck price checker (lib/deck.ts, owner 2027-01-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDeckIndex, deckTotal, isBasic, massEntryUrls, nameKey, parseDeck, plainName, priceDeck, type DeckPrinting } from "../src/lib/deck";
import { deckPrices } from "../src/lib/deck-index";
import { POST } from "../src/app/api/cards/deck/route";

const c = (set: string, n: string, no: string, p: DeckPrinting["p"], id = 1): DeckPrinting & { n: string } => ({ set, s: `${nameKey(n)}-${no}`, no, id, p, n });

test("every common export is read: counts, set codes, foils, categories, headers; maybeboards and tokens are not in the deck", () => {
  const d = parseDeck(`Commander
1 Atraxa, Praetors' Voice (2X2) 190 *F*

Deck (99)
1x Sol Ring (c21) 263 [Ramp]
4 Lightning Bolt
2 lightning bolt
Arcane Signet
1 Fire // Ice
SB: 2 Duress
Sideboard
1 Negate [MOM]
Maybeboard
1 Mox Ruby
Tokens
1 Treasure
`);
  assert.deepEqual(d.lines, [
    { qty: 1, name: "Atraxa, Praetors' Voice", set: "2x2", no: "190", foil: true },
    { qty: 1, name: "Sol Ring", set: "c21", no: "263" },
    { qty: 6, name: "Lightning Bolt" },
    { qty: 1, name: "Arcane Signet" },
    { qty: 1, name: "Fire // Ice" },
    { qty: 2, name: "Duress" },
    { qty: 1, name: "Negate", set: "mom" },
  ]);
  assert.equal(parseDeck("https://moxfield.com/decks/x\n1 Sol Ring").skipped.length, 1);
});

test("names: split cards, accents, treatments", () => {
  assert.equal(nameKey("Fire//Ice"), nameKey("Fire // Ice"));
  assert.equal(nameKey("Lim-D\u00fbl's Vault"), nameKey("Lim-Dul\u2019s Vault"));
  assert.equal(plainName("Sol Ring (0057) (Foil Etched)"), "Sol Ring");
  assert.ok(isBasic("Snow-Covered Island") && !isBasic("Mystic Sanctuary"));
});

test("the cheapest finish of the cheapest usable printing; gold borders, oversized, playtest and foreign copies never", () => {
  const ix = buildDeckIndex([
    c("a", "Sol Ring", "1", [300, 200, null]),
    c("b", "Sol Ring (Extended Art)", "2", [900, null, null]),
    c("world-championship-decks", "Sol Ring", "3", [10, null, null]),
    c("b", "Sol Ring (Oversize)", "4", [10, null, null]),
    c("fourth-edition-foreign-black-border", "Sol Ring", "5", [10, null, null]),
    c("b", "Sol Ring (Spanish)", "6", [10, null, null]),
    c("a", "Delver of Secrets // Insectile Aberration", "7", [50, null, null]),
    c("a", "Unsold Card", "8", [null, null, null]),
  ]);
  const abbr = new Map([["a", "aaa"], ["b", "bbb"]]);
  const rows = priceDeck(parseDeck("2 Sol Ring (BBB) 2\n1 Delver of Secrets\n1 Unsold Card\n1 Nonsense\n1 Sol Ring (AAA) 001 *F*").lines, ix, abbr);
  assert.deepEqual([rows[0].low?.cents, rows[0].low?.f, rows[0].own?.cents], [200, 1, 900]);
  assert.equal(rows[1].low?.cents, 50, "a two-faced card answers to its front face");
  assert.deepEqual([rows[2].found, rows[2].low, rows[3].found], [true, null, false]);
  assert.equal(rows[4].own?.cents, 200, "a foil line is priced as foil");
  assert.deepEqual(deckTotal(rows), { cents: 650, cards: 4, unpriced: 1, missing: 1 });
  assert.deepEqual(deckTotal(rows, true), { cents: 2050, cards: 4, unpriced: 1, missing: 1 });
});

test("the whole list opens on TCGplayer in parts of 75 cards", () => {
  const urls = massEntryUrls(Array.from({ length: 80 }, (_, i) => ({ qty: 1, name: `Card ${i}` })));
  assert.equal(urls.length, 2);
  assert.equal(new URL(urls[1]).searchParams.get("c"), "1 Card 75||1 Card 76||1 Card 77||1 Card 78||1 Card 79");
});

test("on the committed card files: staples are found and priced", () => {
  const { rows, sets } = deckPrices(parseDeck("1 Sol Ring\n1 Lightning Bolt\n1 Fire // Ice\n1 Lim-D\u00fbl's Vault\n1 Dusk // Dawn\n1 Jotun Grunt\n1 Island").lines);
  for (const r of rows) assert.ok(r.low && r.low.cents > 0 && r.low.cents < 2000 && sets[r.low.set], r.name);
});

test("the route: a list in, prices out, never kept by a cache; an empty or broken request is refused", async () => {
  const ask = (body: string) => POST(new Request("https://x/api/cards/deck", { method: "POST", body }));
  const ok = await ask(JSON.stringify({ list: "1 Sol Ring" }));
  assert.equal(ok.headers.get("cache-control"), "no-store");
  assert.equal(((await ok.json()) as { rows: unknown[] }).rows.length, 1);
  for (const bad of ["", "{", "null", JSON.stringify({ list: "  " }), JSON.stringify({ list: 3 })]) assert.equal((await ask(bad)).status, 400);
});
