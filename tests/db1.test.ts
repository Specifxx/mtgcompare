import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BUBBLE, BUBBLE_STORES, DB1, db1Id, db1Live, storeForCoin } from "../src/lib/deals-bubble";
import { XP_TESTS } from "../src/lib/xp";

// db1 (owner, 2026-12-21: pop-ups off; "we can also have something similar on the desktops websites"): the deals bubble on its own,
// phones and desktop, against nothing, read per device.
test("db1: two kit tests, hold is the control, the dates match the bubble's own, 14 days at most", () => {
  for (const id of [DB1.phone, DB1.desk]) {
    const t = XP_TESTS.find((x) => x.id === id);
    assert.ok(t, id);
    assert.deepEqual([...t!.arms], ["hold", "bubble"]);
    assert.equal(t!.start, DB1.start);
    assert.equal(t!.end, DB1.end);
  }
  assert.ok(Date.parse(DB1.end) - Date.parse(DB1.start) <= 14 * 864e5);
  assert.equal(db1Live(Date.parse(DB1.end)), false);
  assert.equal(db1Id(767), DB1.phone);
  assert.equal(db1Id(768), DB1.desk);
});

test("db1: the desktop panel is calm (not modal, no backdrop), never Amazon, labelled Ad", () => {
  const src = readFileSync(new URL("../src/components/DealsBubble.tsx", import.meta.url), "utf8");
  assert.match(src, /className=\{`pbub-pop \$\{theme\}`\} role="dialog" aria-modal="false"/);
  assert.doesNotMatch(src.slice(src.indexOf("open && wide"), src.indexOf("open && !wide")), /backdrop/);
  assert.ok(!/amazon/i.test(src.replace(/\/\/.*$/gm, "")));
  assert.match(src, /pbub-ad">Ad</);
});

// The store split (owner, 2026-12-21: "Yes, 50/50 eBay and TCGplayer"): half the bubbles are eBay's, the store rides on every event.
test("bubble store split: a fair coin between TCGplayer and eBay, the store on every event, eBay links never priced by us", () => {
  assert.deepEqual([...BUBBLE_STORES], ["tcgplayer", "ebay"]);
  assert.equal(storeForCoin(0), "tcgplayer");
  assert.equal(storeForCoin(0.4999), "tcgplayer");
  assert.equal(storeForCoin(0.5), "ebay");
  assert.equal(storeForCoin(0.9999), "ebay");
  assert.equal(BUBBLE.VERSION, "b3");
  const src = readFileSync(new URL("../src/components/DealsBubble.tsx", import.meta.url), "utf8");
  assert.match(src, /\$\{BUBBLE\.VERSION\}-\$\{store\}/);
  assert.match(src, /Deals on \{shop\}/);
  assert.match(src, /commission from \{shop\} purchases/);
});
