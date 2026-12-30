// The quick view's cheapest-price box is text only (owner, 2026-12-22): a "View deal at <store>" button there took too much space and
// pulled buyers past the eBay and TCGplayer rows. Every buy button of the panel is in the price rows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { XP_TESTS, xpLive } from "../src/lib/xp";

test("the quick view has no buy button above its price rows, and test k1 is over", () => {
  const src = readFileSync(new URL("../src/components/QuickView.tsx", import.meta.url), "utf8");
  // "From $X", never the store beside it (owner, 2026-12-30: no best-price spotlight; the rows name the stores).
  const line = src.slice(src.indexOf("function CheapestLine"), src.indexOf("function Skeleton"));
  assert.match(line, />From</);
  assert.doesNotMatch(line, /\bname\b(?!,)|Cheapest price/);
  assert.match(src, /<OfferRowsWithEbay/);
  assert.doesNotMatch(src, /View deal|<OutboundLink|Also on|xpArm\("k1"\)/);
  assert.equal(xpLive(XP_TESTS.find((t) => t.id === "k1")!, Date.parse("2026-12-22T02:00:00Z")), false);
});
