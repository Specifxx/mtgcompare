import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../src/app/(site)/card-prices/[set]/checklist.csv/route";
import { readSet, readSets } from "../src/lib/cards";
import { checklistCsv, setSum } from "../src/lib/set-checklist";

test("the checklist quotes names with commas and quotes, and carries no price", () => {
  assert.equal(checklistCsv([{ number: "1", name: 'Kongming, "Sleeping Dragon"', rarity: "Rare" }, { number: "", name: "Forest", rarity: null }]), 'Number,Card,Rarity,Have\r\n1,"Kongming, ""Sleeping Dragon""",Rare,\r\n,Forest,,\r\n');
});

test("the set's sum counts priced cards only and says nothing about a handful", () => {
  assert.equal(setSum([100, null, 200]), null);
  assert.deepEqual(setSum([...Array(10).fill(900), ...Array(10).fill(100), null, 0]), { cents: 10000, priced: 20, topShare: 90 });
});

test("the download holds every card of the set, and an unknown set is a 404", async () => {
  const set = readSets().sets.find((s) => readSet(s.slug).length > 50)!;
  const res = GET(new Request("https://x.test/"), { params: { set: set.slug } });
  assert.equal(res.status, 200);
  assert.equal((await res.text()).trimEnd().split("\r\n").length, readSet(set.slug).length + 1);
  assert.equal(GET(new Request("https://x.test/"), { params: { set: "no-such-set" } }).status, 404);
});
