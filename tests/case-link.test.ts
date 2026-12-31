import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { caseFor } from "../src/lib/case-link";

const box = { slug: "x-booster-box", productType: "Play Booster Box", setCode: "X" };
const kase = { slug: "x-booster-box-case", name: "X Booster Box Case", productType: "Play Booster Box Case", setCode: "X", lowestPriceCents: 90000, inStockStores: 2, marketplaceOpen: false };

test("a box page gets its own set's buyable case", () => {
  assert.equal(caseFor(box, [kase])?.slug, "x-booster-box-case");
  assert.equal(caseFor({ ...box, productType: "Bundle" }, [{ ...kase, productType: "Bundle Case" }])?.slug, "x-booster-box-case");
  // TCGplayer alone (no store in stock) still counts as buyable.
  assert.ok(caseFor(box, [{ ...kase, inStockStores: 0, marketplaceOpen: true }]));
});

test("no case link for other types, other sets, a case page itself, or an unbuyable case", () => {
  assert.equal(caseFor({ ...box, productType: "Play Booster Pack" }, [kase]), null);
  assert.equal(caseFor({ ...box, productType: "Play Booster Box Case", slug: "y" }, [kase]), null);
  assert.equal(caseFor(box, [{ ...kase, setCode: "Y" }]), null);
  assert.equal(caseFor({ ...box, setCode: null }, [kase]), null);
  assert.equal(caseFor(box, [{ ...kase, inStockStores: 0, marketplaceOpen: false }]), null);
  assert.equal(caseFor(box, [{ ...kase, lowestPriceCents: null }]), null);
  assert.equal(caseFor(box, [{ ...kase, productType: "Bundle Case" }]), null);
});

test("the product page and the quick view offer the case from the same-set read", () => {
  assert.match(readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8"), /caseBuyFor\(p, related, r\.region, "item"\)/);
  assert.match(readFileSync("src/components/CaseBuy.tsx", "utf8"), /data-case-link/);
});
