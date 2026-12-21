import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Boxes and cases everywhere (owner, 2026-12-18; DECISIONS.md): the shared ranking file, the 80/20 holdout and their wiring here.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("rails: the popular set first, then case, box, bundle, the rest only to fill", async () => {
  const { boxFirstTiles } = await import("../src/lib/data");
  const t = (slug: string, set: string, type: string, pop: number) => ({ slug, name: slug, imageUrl: "x", priceCents: 100, url: "u", set, type, pop });
  const out = boxFirstTiles([t("a-pack", "a", "Play Booster Pack", 90), t("a-bundle", "a", "Bundle", 10), t("b-box", "b", "Play Booster Box", 5), t("a-case", "a", "Play Booster Box Case", 1)], 4);
  assert.deepEqual(out.map((x) => x.slug), ["a-case", "a-bundle", "b-box", "a-pack"]);
});

test("search: a query about one set leads with its case and box from the whole index, from 22 Dec only", async () => {
  const { boxFirstProducts } = await import("../src/lib/search-box-first");
  const p = (slug: string, setCode: string, productType: string, open = true) => ({ slug, name: slug, productType, setCode, marketplaceOpen: open, inStockStores: 1 });
  const results = [p("s-pack", "S", "Play Booster Pack"), p("s-bundle", "S", "Bundle"), p("s-deck", "S", "Commander Deck")];
  const all = [...results, p("s-case", "S", "Play Booster Box Case"), p("s-box", "S", "Play Booster Box"), p("s-dead", "S", "Collector Booster Box Case", false)];
  assert.deepEqual(boxFirstProducts(results, all, "spm", 8, Date.parse("2026-12-23T00:00:00Z")).products.map((x) => x.slug), ["s-case", "s-box", "s-pack", "s-bundle", "s-deck"]);
  assert.deepEqual(boxFirstProducts(results, all, "spm", 8, Date.parse("2026-12-20T00:00:00Z")).products.map((x) => x.slug), ["s-pack", "s-bundle", "s-deck"]);
});

test("the holdout boots in <head>, hides bx-only blocks, buy clicks carry their tier, the takeover keeps its own feed", () => {
  assert.match(read("src/app/layout.tsx"), /BX_BOOT_SCRIPT/);
  assert.match(read("src/app/layout.tsx"), /<BxTracker \/>/);
  assert.match(read("src/app/globals.css"), /html:not\(\[data-bx="on"\]\) \.bx-only \{ display: none !important; \}/);
  const link = read("src/components/OutboundLink.tsx");
  assert.match(link, /track\("buy_tier", \{ k: tier, placement \}\)/);
  assert.match(link, /bxClick\(/);
  const layout = read("src/app/[region]/layout.tsx");
  // Singles in the ads (owner, 2026-12-19): one tile in three a single card, dealt in after the boxes-first order.
  assert.match(layout, /const rail = withSingles\(boxFirstTiles\(pool, 20\), singles\);/);
  assert.match(layout, /<TakeoverTcgFeed tiles=\{withSingles\(uniqueTiles\(\[\.\.\.pool\.slice\(0, 10\), \.\.\.tcg\]\), singles\)\} \/>/);
});

test("alert feed: a box points at its same-set case (RiftCompare's alert email adds the case line)", async () => {
  const { buildAlertFeed } = await import("../src/lib/alert-feed");
  const f = buildAlertFeed();
  const linked = Object.values(f.items).filter((it) => it.c);
  assert.ok(linked.length > 0);
  for (const it of linked) assert.match(f.items[it.c!].n, /case/i);
});

test("cm1: the case line test is registered for 2-15 Jan and drawn under the paid rows for the line arm only", async () => {
  const { XP_TESTS } = await import("../src/lib/xp");
  const t = XP_TESTS.find((x) => x.id === "cm1");
  assert.deepEqual(t?.arms, ["off", "line"]);
  assert.equal(t?.start, "2027-01-02T00:00:00Z");
  const line = readFileSync(new URL("../src/components/CaseLine.tsx", import.meta.url), "utf8");
  assert.match(line, /<XpShow id="cm1" arm="line">/);
  assert.match(line, /xpSeen\("cm1"\)/);
  assert.match(line, /placement="case-line"/);
  const strip = readFileSync(new URL("../src/components/EbayStrip.tsx", import.meta.url), "utf8");
  assert.match(strip, /\{caseLine && !preorder && <CaseLine data=\{caseLine\} \/>\}/);
  const lib = readFileSync(new URL("../src/lib/case-line.ts", import.meta.url), "utf8");
  assert.match(lib, /perBox: maths\?\.count && maths\.perBoxCents/);
});
