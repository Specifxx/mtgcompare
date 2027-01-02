// The collection board (owner, 2027-01-02: "improve the collection to be similar to how RiftCompare does it"; lib/vault-board.ts).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { byValue, movers, parsePaid, sinceBought, weekChange, withWeek } from "../src/lib/vault-board";
import { setItemCost, itemKey, type ValuedItem } from "../src/lib/vault";

const item = (id: string, over: Partial<ValuedItem> = {}): ValuedItem => ({ id, name: id, href: `/x/${id}`, image: null, market: "US", currency: "USD", qty: 1, addedCents: 1000, addedAt: "2026-12-01T00:00:00Z", nowCents: 1200, ...over });
const file = (w: Record<string, number>) => ({ products: Object.entries(w).map(([id, c]) => ({ id, prices: { US: { cents: 1200, w: c } } })) });

test("since you bought counts only what has both a price today and a price paid, one market at a time", () => {
  const s = sinceBought([item("a", { qty: 2 }), item("b", { nowCents: null }), item("c", { addedCents: 0 }), item("d", { market: "UK", currency: "GBP", nowCents: 9999 })], "US")!;
  assert.deepEqual([s.paid, s.now, s.diff, s.pct, s.counted, s.lines], [2000, 2400, 400, 20, 1, 3]);
  assert.equal(sinceBought([item("a", { nowCents: null })], "US"), null);
});

test("what moved: most money first, each way, never an item with no week-ago price, and never a wrongly filed one", () => {
  const items = withWeek([item("up"), item("big", { qty: 5 }), item("down"), item("none"), item("flat"), item("odd")], file({ up: 1100, big: 1100, down: 1500, flat: 1200, odd: 100 }));
  const m = movers(items, "US");
  assert.deepEqual(m.up.map((x) => [x.item.id, x.diff]), [["big", 500], ["up", 100]]);
  assert.deepEqual(m.down.map((x) => [x.item.id, x.diff]), [["down", -300]]);
  assert.equal(items.find((i) => i.id === "odd")!.weekCents, null);
  assert.deepEqual(weekChange(items, "US"), { from: 1100 + 5500 + 1500 + 1200, to: 8 * 1200 });
  assert.equal(weekChange(items, "UK"), null);
  // A small part of the value says nothing about the whole of it.
  assert.equal(weekChange(withWeek([item("up"), item("dear", { nowCents: 90000 })], file({ up: 1100 })), "US"), null);
  assert.equal(withWeek([item("card")], null, { card: 1000 })[0].weekCents, 1000);
});

test("dearest first, unpriced last", () => {
  assert.deepEqual(byValue([item("none", { nowCents: null }), item("one"), item("two", { qty: 2 })]).map((i) => i.id), ["two", "one", "none"]);
});

test("what you paid: read as people type it, and an empty box clears it", () => {
  assert.deepEqual(["$1,299.50", "80", "12,50", "1.299,50", "", "abc", "-"].map(parsePaid), [129950, 8000, 1250, 129950, 0, 0, 0]);
  const a = item("a");
  assert.equal(setItemCost([a], itemKey(a), 555)[0].addedCents, 555);
  assert.equal(setItemCost([a], itemKey(a), 0)[0].addedCents, 0);
});

test("My collection is one tap away: in the header and in the phone's bottom bar", () => {
  const src = (f: string) => fs.readFileSync(path.join("src", "components", f), "utf8");
  assert.match(src("Header.tsx"), /<CollectionHeaderLink/);
  assert.match(src("vault/CollectionHeaderLink.tsx"), /href="\/collection"/);
  assert.match(src("BottomNav.tsx"), /href: "\/collection"/);
  for (const part of ["SinceBoughtPanel", "MoversPanel", "CollectionGrid"]) assert.match(src("vault/VaultView.tsx"), new RegExp(`<${part}`));
});
