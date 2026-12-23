// The guides and posts read a kind of product by a word of its name ("Play Booster"), which also brings that word's packs, blisters
// and cases. On 23 December 2026 the reads were cut to a few rows before the boxes were picked out: a market's cheapest rows are all
// packs, so six guides said "None in stock right now" of boxes that 113 stores had, and the by-country guide said it of the US.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FAMILIES, familyOf, whereText, type FamilyKey } from "../src/content/families";
import { buildPublicFiles, type Tables } from "../src/lib/public-data/export";
import { resetPublicData } from "../src/lib/public-data/store";
import { REGION_LIST, type Market } from "../src/lib/regions";

const TODAY = "2026-12-23";
const T0 = new Date(`${TODAY}T01:00:00.000Z`);
const ENV = ["PUBLIC_DATA_MODE", "PUBLIC_DATA_DIR", "DATABASE_URL", "SEALED_DATABASE_URL"] as const;
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));

/** Read the public files of `dir` (the committed ones by default), and no database. */
function readFrom(dir?: string) {
  process.env.PUBLIC_DATA_MODE = "files";
  if (dir) process.env.PUBLIC_DATA_DIR = dir;
  else delete process.env.PUBLIC_DATA_DIR;
  process.env.DATABASE_URL = "postgresql://nobody:nothing@127.0.0.1:1/none";
  delete process.env.SEALED_DATABASE_URL;
  resetPublicData();
}
before(() => readFrom());
after(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  resetPublicData();
});

/** One market's shelf: 80 loose packs and 40 cases of the same words, and among them the boxes. */
function shelf(market: Market): string {
  const products: Tables["Product"] = [];
  const stats: Tables["ProductStat"] = [];
  const add = (id: string, name: string, productType: string, setCode: string, cents: number) => {
    products.push({ id, groupKey: id, slug: id, name, productType, setCode, imageUrl: null, createdAt: T0 });
    stats.push({ productId: id, market, lowestPriceCents: cents, inStockStores: 4, listedStores: 5, marketplaceOpen: false, medianOpenCents: null });
  };
  for (const kind of ["Play", "Collector"]) {
    for (let i = 0; i < 80; i++) add(`${kind}-pack-${i}`.toLowerCase(), `Set ${i} ${kind} Booster Pack`, `${kind} Booster Pack`, "fdn", 400 + i);
    for (let i = 0; i < 40; i++) add(`${kind}-case-${i}`.toLowerCase(), `Set ${i} ${kind} Booster Box Case`, `${kind} Booster Box Case`, "fdn", 200000 + i);
  }
  add("trk-play", "Star Trek Play Booster Box", "Play Booster Box", "trk", 10495);
  add("fra-play", "Reality Fracture Play Booster Box", "Play Booster Box", "fra", 10999);
  add("hob-play", "The Hobbit Play Booster Box", "Play Booster Box", "hob", 12500);
  add("trk-coll", "Star Trek Collector Booster Box", "Collector Booster Box", "trk", 36999);
  add("nau-play", "Nauctis: The Sunken Realm Play Booster Box", "Play Booster Box", "nau", 9900); // out on 5 February 2027
  const tables: Tables = { Product: products, ProductStat: stats, Offer: [], StoreStat: [], EbayListing: [] };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mtg-shelf-"));
  for (const [name, body] of buildPublicFiles(tables, { generatedAt: T0, source: "test" })) fs.writeFileSync(path.join(dir, name), body);
  return dir;
}

test("a market's boxes are found however many packs and cases share their name, and a pre-order is never one in stock", async () => {
  const { boxesIn, familyIn } = await import("../src/content/live");
  readFrom(shelf("US"));
  try {
    const slugs = async (key: FamilyKey, take: number, order: "asc" | "desc" = "asc") => (await familyIn("US", key, take, order, TODAY)).map((p) => p.slug);
    assert.deepEqual(await slugs("play-box", 2), ["trk-play", "fra-play"]);
    assert.deepEqual(await slugs("play-box", 9, "desc"), ["hob-play", "fra-play", "trk-play"], "the dearest rows are cases");
    assert.deepEqual(await slugs("collector-box", 3), ["trk-coll"]);
    assert.deepEqual((await boxesIn("US", 8, "desc", TODAY)).map((p) => p.slug), ["trk-coll", "hob-play", "fra-play", "trk-play"]);
    assert.equal((await familyIn("US", "play-box", 1, "asc", "2027-02-05"))[0]?.slug, "nau-play", "in stock from its release day on");

    const { loadGuideData } = await import("../src/content/guides/data");
    const { REGIONS } = await import("../src/lib/regions");
    const g = await loadGuideData("magic-sealed-products-explained", REGIONS.us, T0);
    assert.equal(g.rows["play-box"]?.[0]?.slug, "trk-play");
    assert.equal(g.rows["collector-box"]?.[0]?.slug, "trk-coll");
  } finally {
    readFrom();
  }
});

test("on today's files every market's cheapest of a kind is the one the guides read", async () => {
  const { familyIn } = await import("../src/content/live");
  const { prisma } = await import("../src/lib/db");
  const { cardSelect, OPEN, toCard } = await import("../src/lib/data");
  const { SETS } = await import("../src/lib/sets");
  const upcoming = new Set(SETS.filter((s) => s.releaseDate > TODAY).map((s) => s.code));
  for (const { market } of REGION_LIST) {
    const rows = await prisma.productStat.findMany({ where: { market, ...OPEN, lowestPriceCents: { gt: 0 } }, select: cardSelect });
    const open = rows.map(toCard).filter((p) => !p.setCode || !upcoming.has(p.setCode));
    for (const { key } of FAMILIES) {
      const prices = open.filter((p) => familyOf(p.name)?.key === key).map((p) => p.lowestPriceCents!).sort((a, b) => a - b);
      const read = async (order: "asc" | "desc") => (await familyIn(market, key, 5, order, TODAY)).map((p) => p.lowestPriceCents);
      assert.deepEqual(await read("asc"), prices.slice(0, 5), `${market} ${key}: the cheapest`);
      assert.deepEqual(await read("desc"), prices.reverse().slice(0, 5), `${market} ${key}: the dearest`);
    }
  }
});

test("a guide's table calls a pre-order a pre-order", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: T0 });
  const p = (setCode: string, inStockStores: number, marketplaceOpen: boolean) => ({ setCode, inStockStores, marketplaceOpen });
  assert.equal(whereText(p("trk", 4, true)), "4 stores + TCGplayer");
  assert.equal(whereText(p("trk", 0, true)), "TCGplayer");
  assert.equal(whereText(p("trk", 0, false)), "—");
  assert.equal(whereText(p("nau", 1, false)), "Pre-order · 1 store");
  assert.equal(whereText(p("nau", 0, false)), "—");
});
