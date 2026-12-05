import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The eBay stand-out A/B (2026-11-19, DECISIONS.md "eBay stand-out row, 50/50").
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("no eBay stand-out styling: paid rows blend in as ordinary price rows (owner, 2026-12-05)", () => {
  const css = read("src/app/globals.css");
  assert.doesNotMatch(css, /data-ebaypop="pop"/, "the pop arm's tint and bigger button are retired");
});

test("the arm is assigned in the browser, counted once a visit, and quick-view clicks are skipped", () => {
  const lib = read("src/lib/ebay-pop.ts");
  assert.match(lib, /EBAY_POP_KEY = "ebay-pop"/);
  assert.match(lib, /Math\.random\(\) < 0\.5/);
  assert.match(lib, /closest\('\[role="dialog"\]'\)\) return/);
  assert.match(read("src/app/layout.tsx"), /<EbayPopArm \/>/);
  assert.match(read("src/components/OutboundLink.tsx"), /ebayPopClick\(el\)/);
});
