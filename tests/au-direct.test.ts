import { test } from "node:test";
import assert from "node:assert/strict";
import { AU_DIRECT_SHAREDID, auDirectArm, DIRECT_ABROAD, visitorRegion, withSharedId } from "../src/lib/au-direct";

test("au-direct: only an Australian visitor (saved pick first, else time zone) is in the test", () => {
  assert.equal(visitorRegion(null, "Australia/Sydney"), "au");
  assert.equal(visitorRegion("us", "Australia/Sydney"), "us");
  assert.equal(visitorRegion("au", "America/New_York"), "au");
  assert.equal(visitorRegion(null, "America/New_York"), "us");
  assert.equal(visitorRegion(null, undefined), null);
});

test("au-direct: a stored arm sticks, a fresh one is a 50/50 draw", () => {
  assert.equal(auDirectArm("note", 0.9), "note");
  assert.equal(auDirectArm("control", 0.1), "control");
  assert.equal(auDirectArm(null, 0.1), "note");
  assert.equal(auDirectArm("junk", 0.7), "control");
});

test("au-direct: each arm swaps only the Impact shared id, keeping the tag and destination", () => {
  const href = "https://partner.tcgplayer.com/c/7385758/1780961/21018?u=https%3A%2F%2Fwww.tcgplayer.com%2Fproduct%2F1&sharedid=mtg-us-card-tcgplayer";
  const out = new URL(withSharedId(href, AU_DIRECT_SHAREDID.note));
  assert.equal(out.origin + out.pathname, "https://partner.tcgplayer.com/c/7385758/1780961/21018");
  assert.equal(out.searchParams.get("u"), "https://www.tcgplayer.com/product/1");
  assert.equal(out.searchParams.get("sharedid"), "mtg-au-card-tcgplayer-direct");
  assert.equal(withSharedId("https://www.ebay.com/sch/i.html?_nkw=x", "y"), "https://www.ebay.com/sch/i.html?_nkw=x");
  assert.equal(withSharedId("not a url", "y"), "not a url");
});

test("TCGplayer Direct abroad: Canada and the UK get their own flat rate and shared id, no other region a line", () => {
  assert.deepEqual(Object.keys(DIRECT_ABROAD).sort(), ["ca", "uk"]);
  assert.match(DIRECT_ABROAD.ca!.note, /Canada.*US\$7\.99 flat, duties extra/);
  assert.match(DIRECT_ABROAD.uk!.note, /UK.*US\$9\.99 flat, duties extra/);
  const ids = [...Object.values(AU_DIRECT_SHAREDID), ...Object.values(DIRECT_ABROAD).map((d) => d!.sharedId)];
  assert.equal(new Set(ids).size, ids.length);
});
