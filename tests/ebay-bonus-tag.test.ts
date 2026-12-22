import { test } from "node:test";
import assert from "node:assert/strict";
import { ebayMarkHref } from "../src/lib/ebay-bonus-tag";
import { ebaySearchUrl } from "../src/lib/affiliate";

// The eBay purchase bonus (RiftCompare src/lib/ebay-bonus.ts, 2026-12-22): the account's mark goes on our own eBay links and nothing else.
const MARK = "gwabcd2345";

test("our eBay link carries the mark at the end of its customid, once", () => {
  const href = ebaySearchUrl("booster box", "us", "giveaway-bonus");
  const marked = ebayMarkHref(href, MARK)!;
  const [before, after] = [href, marked].map((u) => new URL(u).searchParams.get("customid"));
  assert.equal(after, `${before}-${MARK}`);
  assert.equal(ebayMarkHref(marked, MARK), null);
});

test("Amazon, TCGplayer, stores and untagged eBay links are never touched", () => {
  for (const u of ["https://www.amazon.com/dp/B0?ascsubtag=x", "https://partner.tcgplayer.com/c/1?sharedid=x", "https://shop.example/?customid=x", "https://www.ebay.com/itm/1"])
    assert.equal(ebayMarkHref(u, MARK), null, u);
});
