// The region home's "What changed this week" shelf (components/home/HomeChanged.tsx; owner, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickChanged, type Back, type Drop } from "../src/components/home/HomeChanged";

const drop = (slug: string) => ({ card: { slug, setCode: null }, move: { slug, pct: -20 } }) as unknown as Drop;
const back = (slug: string, setCode: string | null = null) => ({ card: { slug, setCode }, back: { slug, day: 1 } }) as unknown as Back;
const slugs = (d: Drop[], b: Back[], take?: number) => pickChanged(d, b, take).map((x) => x.card.slug);

test("drops and restocks take turns, a product appears once, six at most", () => {
  assert.deepEqual(slugs([drop("a"), drop("b")], [back("c"), back("a"), back("d")]), ["a", "c", "b", "d"]);
  assert.equal(slugs([..."abcdefgh"].map(drop), []).length, 6);
  assert.deepEqual(slugs([], []), []);
});
