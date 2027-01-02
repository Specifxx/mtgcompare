import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { navGroups } from "../src/lib/nav";
import { dealsMenuColumns } from "../src/components/ShopMenu";
import { ebayGradedCardUrl, PLACEMENTS } from "../src/lib/affiliate";

// Singles back (owner, 2026-12-19; DECISIONS.md): the product page's chase cards and the card prices links in both menus.

test("the product page draws the set's chase cards from top.json, with paid links and graded copies for US$20+", () => {
  const page = fs.readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.match(page, /readTop\(\)\.bySealed\[p\.setCode\]/);
  assert.match(page, /<ChaseCards /);
  const comp = fs.readFileSync("src/components/ChaseCards.tsx", "utf8");
  for (const p of ["product-chase-tcgplayer", "product-chase-ebay", "product-chase-graded"]) {
    assert.ok((PLACEMENTS as readonly string[]).includes(p), p);
    assert.ok(comp.includes(`"${p}"`), p);
  }
  assert.match(comp, /CHASE_GRADED_MIN_CENTS = 2000/);
  assert.match(comp, /REL_SPONSORED/);
  assert.ok(!/robots=|noindex/.test(comp), "no robots change");
});

test("the graded search is eBay US's graded CCG cards", () => {
  const u = new URL(ebayGradedCardUrl("Sheoldred, the Apocalypse Dominaria United", "product-chase-graded"));
  assert.equal(u.searchParams.get("_sacat"), "183454");
  assert.equal(u.searchParams.get("Graded"), "Yes");
});

test("card prices are in the phone menu and the Deals menu, region-less", () => {
  const g = navGroups("us", "2026-12-19").find((x) => x.title === "Card prices");
  assert.ok(g);
  assert.deepEqual(g!.links.map((l) => l.href), ["/card-prices", "/card-prices/compare", "/card-prices/movers", "/card-prices/search"]);
  const col = dealsMenuColumns("au", "2026-12-19").find((c) => c.title === "Card prices");
  assert.ok(col && col.links.every((l) => l.href.startsWith("/card-prices")));
});
