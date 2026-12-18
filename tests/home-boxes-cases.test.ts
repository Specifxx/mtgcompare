import { test } from "node:test";
import assert from "node:assert/strict";
import { boxesAndCases, type ProductCardData } from "../src/lib/data";

// Owner, 2026-12-18: "Lets just change it to boxes for now and see how it performs in 7 days"; "cases are important".
const p = (slug: string, productType: string, setCode: string, releaseDate: string) => ({ slug, productType, setCode, releaseDate }) as ProductCardData;

test("the home's first tab: newest set first, each set's play case, play box, collector case, collector box; eight at most", () => {
  const got = boxesAndCases([
    p("old-box", "Play Booster Box", "OLD", "2025-01-01"),
    p("new-cbox", "Collector Booster Box", "NEW", "2026-11-01"),
    p("new-box", "Play Booster Box", "NEW", "2026-11-01"),
    p("new-case", "Play Booster Box Case", "NEW", "2026-11-01"),
    p("new-ccase", "Collector Booster Box Case", "NEW", "2026-11-01"),
    p("old-case", "Play Booster Box Case", "OLD", "2025-01-01"),
    p("new-box", "Play Booster Box", "NEW", "2026-11-01"),
  ]).map((x) => x.slug);
  assert.deepEqual(got, ["new-case", "new-box", "new-ccase", "new-cbox", "old-case", "old-box"]);
  const many = Array.from({ length: 12 }, (_, i) => p(`b${i}`, "Play Booster Box", `S${i}`, `2026-0${(i % 9) + 1}-01`));
  assert.equal(boxesAndCases(many).length, 8);
});
