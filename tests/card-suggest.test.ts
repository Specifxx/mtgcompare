import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "@/app/api/cards/search/route";

// The search box's single cards (owner, 2027-01-02: "if you search a set or a card number, the search bar should also still work").
// Read from the committed price files, so a query is one that stays true: an old set, a card's printed number.
const ask = async (q: string) => (await GET(new Request(`https://x.test/api/cards/search?q=${encodeURIComponent(q)}`))).json() as Promise<{ hits: { n: string; no: string; setName: string }[]; total: number; sets: { name: string }[]; fixed: string | null }>;

test("a set's name and its code find the set and its cards", async () => {
  for (const q of ["bloomburrow", "blb"]) {
    const a = await ask(q);
    assert.equal(a.sets[0].name, "Bloomburrow", q);
    assert.ok(a.hits.length > 0 && a.hits.every((h) => h.setName === "Bloomburrow"), q);
  }
});

test("a set's code with a number finds that card", async () => {
  const a = await ask("fdn 101");
  assert.ok(a.hits.length > 0);
  assert.ok(a.hits.every((h) => /Foundations/.test(h.setName) && Number.parseInt(h.no, 10) === 101), JSON.stringify(a.hits));
});

test("a mistyped name says what it was read as; nonsense finds nothing", async () => {
  assert.equal((await ask("sheolred")).fixed, "sheoldred");
  const none = await ask("qqqqzzzz");
  assert.equal(none.total, 0);
  assert.deepEqual(none.sets, []);
});
