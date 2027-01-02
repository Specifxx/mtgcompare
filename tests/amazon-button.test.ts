import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The Amazon row's button (the stores' soft button since 2026-12-02, mobile test report BUG-02; it was the large yellow
// .btn-amazon, DECISIONS.md 2026-11-18) and the quick view's "See full page" button.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the Amazon row's button is the partners' green one, priced or not", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.btn-amazon \{[^}]*bg-\[#F5A524\][^}]*text-\[#111\][^}]*hover:bg-\[#DC8A0B\]/s, "the amber class still exists");
  const rows = read("src/components/OfferRows.tsx");
  // one button for the priced "View deal" and the unpriced "Check Amazon" row; the row wears the partners' green button, not the
  // large yellow one (mobile test report, 2026-12-02, BUG-02: the yellow Check Amazon row read as an ad above the cheapest store)
  assert.match(rows, /"btn-buy" : "btn-store"/, "the three partners are green, every store grey (owner, 2027-01-02)");
  assert.doesNotMatch(rows, /d\.kind === "amazon" \? "btn-amazon"/);
  assert.match(rows, /Check on \$\{d\.kind === "amazon" \? "Amazon" : "TCGplayer"\}/);
});

test("the quick view has a tall, labelled See full page button to the product page", () => {
  const qv = read("src/components/QuickView.tsx");
  assert.match(qv, /<Link href=\{head\.href\}[^>]*data-see-full-page[^>]*min-h-12/);
  assert.match(qv, /See full page: price history and details/);
});
