import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ebayGradedCardUrl } from "../src/lib/affiliate";

test("graded search: eBay US card category, Graded = Yes, Buy It Now, tagged", () => {
  const u = new URL(ebayGradedCardUrl("Gaea's Cradle Urza's Saga", "card-ebay-graded"));
  assert.equal(u.host, "www.ebay.com");
  assert.equal(u.searchParams.get("_sacat"), "183454");
  assert.equal(u.searchParams.get("Graded"), "Yes");
  assert.equal(u.searchParams.get("LH_BIN"), "1");
  assert.equal(u.searchParams.get("campid"), "5339155912");
  assert.match(u.searchParams.get("customid") ?? "", /card-ebay-graded/);
});

test("the card page shows the graded row only for a card worth US$20+", () => {
  const page = readFileSync("src/app/(site)/card-prices/[set]/[card]/page.tsx", "utf8");
  assert.match(page, /topCents >= 2000 \? ebayGradedCardUrl/);
  assert.match(page, /placement="card-ebay-graded"/);
});
