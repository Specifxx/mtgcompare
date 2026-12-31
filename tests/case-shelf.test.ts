// "A big push for big ticket items worth $600+ like cases" (owner, 2026-12-31): the cases a cases page, a set page and the home open with.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickCases } from "../src/lib/case-link";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const c = (slug: string, lowestPriceCents: number | null, inStockStores: number, productType = "Booster Box Case", marketplaceOpen = false) => ({ slug, setCode: "X", name: slug, productType, lowestPriceCents, inStockStores, marketplaceOpen });

test("buyable cases only, the US$600+ ones first, then what most stores have; none past US$4,000", () => {
  const all = [c("cheap", 40000, 9), c("big-few", 90000, 1), c("big-many", 64000, 5), c("dear", 900000, 9), c("gone", 70000, 0), c("ebay-only", 70000, 0, "Bundle Case", true), c("box", 70000, 9, "Booster Box")];
  assert.deepEqual(pickCases(all, 9).map((x) => x.slug), ["big-many", "big-few", "ebay-only", "cheap"]);
  assert.equal(pickCases(all, 1).length, 1);
});

test("the shelf opens the case pages and the set's products; every button has its own tag", () => {
  const type = read("src/app/[region]/type/[type]/page.tsx"), set = read("src/app/[region]/sets/[set]/page.tsx"), aff = read("src/lib/affiliate.ts");
  assert.match(type, /<CaseShelf title="Popular cases to buy today"/);
  assert.match(set, /<CaseShelf title=\{`Buy \$\{s\.name\} by the case`\}/);
  for (const p of ["cases-case-ebay", "cases-case-tcg", "set-case-ebay", "set-case-tcg"]) assert.ok(aff.includes(`"${p}"`), p);
  assert.match(read("src/lib/home-moving.ts"), /CASES_MIN = 3/);
});
