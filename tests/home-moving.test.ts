// "See what's moving before you buy" (owner, 2026-12-28): the home pages' one section of moving prices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { ProductCardData } from "../src/lib/data";
import { readGold } from "../src/lib/gold-file";
import { boardAt, movingBoards, MOVING_ROWS } from "../src/lib/home-moving";
import { REGIONS } from "../src/lib/regions";
import type { BackInStock, PriceMove } from "../src/lib/stock";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const boards = read("src/components/home/MovingBoards.tsx");
const css = read("src/app/globals.css");
const block = css.slice(css.indexOf("/* moving:start"), css.indexOf("/* moving:end"));

const card = (n: number) => ({ slug: `box-${n}`, name: `Box ${n}`, setCode: null, productType: "Booster Box", imageUrl: null, lowestPriceCents: 10000, medianOpenCents: 10000 + n * 1000 }) as unknown as ProductCardData;
const cards = (n: number) => Array.from({ length: n }, (_, i) => card(i + 1));
const data = (n: number) => ({
  gold: null,
  deals: cards(n),
  drops: cards(n).map((c) => ({ card: c, move: { slug: c.slug, pct: -12 } as unknown as PriceMove })),
  backs: cards(n).map((c) => ({ card: c, back: { slug: c.slug } as unknown as BackInStock })),
});

test("up to six boards in the owner's order: the prepared file's three, then the page's own deals, drops and restocks", () => {
  const all = movingBoards(REGIONS.us, { ...data(6), gold: readGold("US") });
  const ids = ["movers", "vanishing-stock", "price-gaps", "savings", "price-drops", "back"];
  assert.deepEqual(all.map((b) => b.id), ids.filter((id) => all.some((b) => b.id === id)));
  assert.deepEqual(all.slice(-3).map((b) => b.id), ids.slice(3));
  for (const b of all) {
    assert.ok(b.rows.length >= 2 && b.rows.length <= MOVING_ROWS, b.id);
    for (const row of b.rows) {
      assert.match(row.slug, /^[a-z0-9-]+$/, "a real product page");
      assert.ok(row.price && row.badge && !/undefined|NaN/.test(row.price + row.badge), row.slug);
    }
  }
});

test("a board with nothing real in it is not drawn, and a saving is worked out from the page's own prices", () => {
  assert.deepEqual(movingBoards(REGIONS.us, data(1)), []);
  const all = movingBoards(REGIONS.us, data(3));
  assert.deepEqual(all.map((b) => b.id), ["savings", "price-drops", "back"]);
  assert.deepEqual(all[0].rows.map((x) => x.badge), ["Save 9%", "Save 17%", "Save 23%"]);
  assert.equal(all[1].rows[0].badge, "\u221212%");
  assert.deepEqual(movingBoards(REGIONS.us, { gold: null, deals: [{ ...card(1), medianOpenCents: 9000 }, card(2)] }), [], "no saving, no row");
});

test("without a plan the prepared boards read two rows, as before; deals, drops and restocks stay free", () => {
  for (const b of movingBoards(REGIONS.us, { ...data(4), gold: readGold("US") })) assert.equal(b.free, ["movers", "vanishing-stock", "price-gaps"].includes(b.id) ? 2 : null, b.id);
});

test("the boards change calmly on one still stage: in place, one change at a time, none played on a fast flick (owner, 2026-12-29)", () => {
  const stage = read("src/components/home/use-moving-stage.ts");
  assert.deepEqual([-1, 0, 0.2, 0.5, 0.99, 3].map((p) => boardAt(p, 6)), [0, 0, 1, 3, 5, 5]);
  assert.match(boards, /useMovingStage\(count, /);
  assert.doesNotMatch(boards + stage, /setInterval|scrollIntoView|preventDefault\(\);\s*scroll/);
  assert.match(stage, /const GAP_MS = 900;/, "a board stays long enough to be seen");
  assert.match(stage, /set\(want\)/, "straight to the board the scroll rests on, never through the ones between");
  assert.match(stage, /prefers-reduced-motion: reduce/, "plain tabs, nothing pinned");
  assert.ok(block.length > 500);
  assert.match(block, /\.mv-pin\[data-pin="on"\] > \.mv-stage \{ position: sticky/);
  assert.match(block, /@media \(scripting: none\)/, "every board shows without scripts");
  assert.doesNotMatch(block, /position: fixed|infinite|@keyframes|animation|rotate/);
});

test("the tabs work by tap and by keyboard, and every row is a link in the server's HTML", () => {
  for (const re of [/role="tablist"/, /role="tab"/, /role="tabpanel"/, /aria-selected=/, /ArrowRight/, /ArrowLeft/, /"Home"/, /"End"/, /tabIndex=\{i === at \? 0 : -1\}/]) assert.match(boards, re);
  assert.match(boards, /href=\{`\/\$\{region\}\/p\/\$\{row\.slug\}`\} prefetch=\{false\}/);
  assert.match(boards, /b\.rows\.map\(/);
});

test("every home draws it once, first under the ads, with the in-stock products still on the page below", () => {
  for (const [f, shelf] of [["src/app/(site)/page.tsx", "<HomeRegionGrid"], ["src/app/[region]/page.tsx", "<Tabs tabs={shelf}"]] as const) {
    const page = read(f);
    assert.equal(page.split("<HomeMoving ").length, 2, f);
    assert.ok(page.indexOf("BrowseAds ") < page.indexOf("<HomeMoving "), f);
    assert.ok(page.indexOf("<HomeMoving ") < page.indexOf(shelf), f);
    assert.doesNotMatch(page, /<(HomePeek|HomeChanged)\b/, f);
  }
  for (const f of ["components/home/HomeChanged.tsx", "components/plans/HomePeek.tsx", "components/plans/PremiumPeek.tsx"]) assert.ok(!existsSync(new URL(`../src/${f}`, import.meta.url)), `${f} is gone`);
  assert.doesNotMatch(read("src/components/home/HomeMoving.tsx"), /prisma|unstable_cache|await/, "prepared data only");
});
