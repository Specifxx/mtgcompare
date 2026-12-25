// Writes every public table to data/public/ (src/lib/public-data/format.ts), the files the site reads instead of Neon.
// Run by .github/workflows/sealed-import.yml after each import, which commits the result to main: that commit is the
// release that puts the new prices live (a data commit changes the repository, so Vercel builds it).
//
//   DATABASE_URL=… npx tsx scripts/export-public-data.ts [--out data/public]
//
// Reads each table once, whole (rule 3 in src/lib/db.ts: whole-table reads belong in scripts), ~25 MB from Neon per run. Refuses
// to write a snapshot that looks broken (no products, or under half of the last snapshot's products or offers), so a bad import
// or a half-empty database never reaches the site: the last good files stay.
process.env.MTGCOMPARE_SCRIPT = "1";

import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { buildPublicFiles, type Tables } from "../src/lib/public-data/export";
import { FILES, META_FILE, type PublicDataMeta } from "../src/lib/public-data/format";
import { execFileSync } from "node:child_process";
import { readCulled } from "../src/lib/culled";
import { demandSlugs, focusCatalog, mergedPages, movedAway, type FocusOffer, type FocusProduct, type ProductPage } from "../src/lib/focus";
import { dayOf, forgetFloorDays, HISTORY_FILE, isPriceHistory, updatePriceHistory, type PriceHistory } from "../src/lib/price-history";
import { readTcgHistory, readTcgMarket, TCG_HISTORY_FILE, tcgRows } from "../src/lib/tcg-market";
import { buildPricedSets, serializePricedSets } from "../src/lib/priced-sets";
import { floorCents, TYPE_BY_LABEL } from "../src/lib/sealed-title";
import { STORES } from "../src/lib/stores";
import { buildGold, writeGold } from "../src/lib/gold-file";
import { STORE_HISTORY_FILE, storeRows, type OfferLike } from "../src/lib/store-history";
import { CALLS_FILE, isCallLog, recordCalls, type CallLog } from "../src/lib/insights";

const BATCH = 5000;

async function all<T>(read: (skip: number) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let skip = 0; ; skip += BATCH) {
    const page = await read(skip);
    out.push(...page);
    if (page.length < BATCH) return out;
  }
}

const CULLED_FILE = "culled.json";

/** Search Console page demand from this repo's `demand` branch (RiftCompare's sister-demand job); none when it can't be read. */
function readDemand(): Set<string> {
  try {
    execFileSync("git", ["fetch", "--quiet", "--depth=1", "origin", "demand"], { stdio: "ignore", timeout: 60_000 });
    const raw = execFileSync("git", ["show", "FETCH_HEAD:gsc-pages.json"], { encoding: "utf8", timeout: 30_000 });
    const s = demandSlugs((JSON.parse(raw) as { pages?: Record<string, number[]> }).pages ?? {});
    console.log(`[export] ${s.size} product pages with search demand`);
    return s;
  } catch {
    console.log("[export] no demand branch: the focus rule alone decides");
    return new Set();
  }
}

/** The pages the last snapshot listed; none before the first export. */
function readListed(dir: string): ProductPage[] {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, FILES.Product), "utf8")) as ProductPage[];
  } catch {
    return [];
  }
}

async function main() {
  const outArg = process.argv.indexOf("--out");
  const dir = path.resolve(outArg > 0 ? process.argv[outArg + 1] : path.join(process.cwd(), "data", "public"));
  const tables: Tables = {
    Product: await all((skip) => prisma.product.findMany({ orderBy: { id: "asc" }, skip, take: BATCH })),
    Offer: await all((skip) => prisma.offer.findMany({ orderBy: { id: "asc" }, skip, take: BATCH })),
    ProductStat: await all((skip) => prisma.productStat.findMany({ orderBy: [{ productId: "asc" }, { market: "asc" }], skip, take: BATCH })),
    StoreStat: await all((skip) => prisma.storeStat.findMany({ orderBy: { store: "asc" }, skip, take: BATCH })),
    EbayListing: await all((skip) => prisma.ebayListing.findMany({ orderBy: [{ feed: "asc" }, { rank: "asc" }], skip, take: BATCH })).catch((e) => {
      console.warn(`[export] EbayListing unreadable (${(e as Error).message.slice(0, 120)}); exported empty.`);
      return [];
    }),
  } as unknown as Tables;

  // Sanity: never replace good files with a broken snapshot.
  let previous: PublicDataMeta | null = null;
  try {
    previous = JSON.parse(fs.readFileSync(path.join(dir, META_FILE), "utf8")) as PublicDataMeta;
  } catch {
    /* first export */
  }
  const n = { products: tables.Product.length, offers: tables.Offer.length };
  if (!n.products || !n.offers) throw new Error(`refusing to export: ${n.products} products, ${n.offers} offers`);

  // The low-traction cull (lib/focus.ts, owner 2026-11-07): only listed products, their offers and stats reach the site. The
  // database and the price history below keep everything, so a product that qualifies again comes back with its chart.
  // A page that joined another product's (lib/focus.ts mergedPages) is known only from the files this run replaces. People who find the
  // old address on Google are looking for the page it leads to, so their searches count for that one.
  const demand = readDemand();
  const pages = tables.Product as unknown as ProductPage[];
  const moved = mergedPages(pages, { products: readListed(dir), culled: readCulled(dir) });
  for (const [slug, { to }] of moved) if (demand.has(slug)) demand.add(to);
  const { keep, culled } = focusCatalog(tables.Product as unknown as FocusProduct[], tables.Offer as unknown as FocusOffer[], demand);
  // One that has not ended, but whose listings are another product's now (lib/focus.ts movedAway), goes there too.
  const away = movedAway(pages, keep);
  for (const [slug, { to, id }] of [...moved, ...away]) culled[slug] = `p:${away.get(to)?.to ?? to}${id ? `:${id}` : ""}`;
  const listed = { ...tables } as Tables;
  listed.Product = tables.Product.filter((r) => keep.has(String(r.id)));
  listed.Offer = tables.Offer.filter((r) => keep.has(String(r.productId)));
  listed.ProductStat = tables.ProductStat.filter((r) => keep.has(String(r.productId)));
  // Never replace good files with a snapshot under half the last one. The last files hold listed rows once a focused export has
  // run (culled.json is there), the whole tables before that.
  const focused = fs.existsSync(path.join(dir, CULLED_FILE));
  const base = focused ? listed : tables;
  for (const model of ["Product", "Offer"] as const) {
    const before = previous?.counts?.[model] ?? 0;
    const now = base[model].length;
    if (before && now < before / 2) throw new Error(`refusing to export: ${model} fell from ${before} to ${now} rows`);
  }
  console.log(`[export] focus: ${listed.Product.length} of ${tables.Product.length} products listed, ${Object.keys(culled).length - moved.size - away.size} culled, ${moved.size + away.size} old addresses on the page they joined`);

  const files = buildPublicFiles(listed, { generatedAt: new Date(), source: process.env.DB_SOURCE_NAME || "DATABASE_URL" });
  fs.mkdirSync(dir, { recursive: true });
  // Where each address that is no longer a page goes (lib/culled.ts).
  files.set(CULLED_FILE, `${JSON.stringify(Object.fromEntries(Object.entries(culled).sort(([a], [b]) => (a < b ? -1 : 1))))}\n`);
  let bytes = 0;
  for (const [name, body] of files) {
    fs.writeFileSync(path.join(dir, name), body);
    bytes += body.length;
  }
  // The daily price history (lib/price-history.ts): today's cheapest in-stock price and in-stock store count per product per market,
  // folded into the file already in the checkout (the last import's), so the history rides with the snapshot it came from.
  const historyPath = path.join(dir, HISTORY_FILE);
  let prevHistory: PriceHistory | null = null;
  try {
    const j = JSON.parse(fs.readFileSync(historyPath, "utf8")) as unknown;
    prevHistory = isPriceHistory(j) ? j : null;
  } catch {
    /* first run: scripts/backfill-price-history.ts seeds it from git */
  }
  const slugOf = new Map((tables.Product as unknown as { id: string; slug: string }[]).map((p) => [p.id, p.slug]));
  const todayRows = (tables.ProductStat as unknown as { productId: string; market: string; lowestPriceCents: number | null; inStockStores: number; marketplaceOpen: boolean }[])
    .map((s) => ({ market: s.market, slug: slugOf.get(s.productId) ?? "", cents: s.inStockStores > 0 || s.marketplaceOpen ? s.lowestPriceCents : null, stores: s.inStockStores }))
    .filter((r) => r.slug);
  const typeOf = new Map((tables.Product as unknown as { slug: string; productType: string }[]).map((p) => [p.slug, TYPE_BY_LABEL.get(p.productType)?.key]));
  const typeFloor = (market: string, slug: string) => {
    const type = typeOf.get(slug);
    return type ? floorCents(type, market) : 0;
  };
  const history = JSON.stringify(forgetFloorDays(updatePriceHistory(prevHistory, todayRows, dayOf(new Date())), typeFloor));
  fs.writeFileSync(historyPath, history);
  bytes += history.length;
  // The STORE-ONLY history (lib/store-history.ts: independent stores' own prices, never TCGplayer, eBay or Amazon) behind Market Insights,
  // and that day's logged calls (lib/insights.ts recordCalls: written once, never edited, scored later on /<region>/insights).
  const storePath = path.join(dir, STORE_HISTORY_FILE);
  let prevStore: PriceHistory | null = null;
  try {
    const j = JSON.parse(fs.readFileSync(storePath, "utf8")) as unknown;
    prevStore = isPriceHistory(j) ? j : null;
  } catch {
    /* first run: scripts/backfill-store-history.ts seeds it from git */
  }
  const storeHistory = forgetFloorDays(updatePriceHistory(prevStore, storeRows(tables.Product as unknown as { id: string; slug: string }[], tables.Offer as unknown as OfferLike[]), dayOf(new Date())), typeFloor);
  const storeBody = JSON.stringify(storeHistory);
  fs.writeFileSync(storePath, storeBody);
  bytes += storeBody.length;
  // The Gold and Diamond tools' files, worked out from it (lib/gold-file.ts).
  bytes += writeGold(buildGold(storeHistory, listed.Product as unknown as Parameters<typeof buildGold>[1], tables.Offer as unknown as OfferLike[]), dir);
  const callsPath = path.join(dir, CALLS_FILE);
  let prevCalls: CallLog | null = null;
  try {
    const j = JSON.parse(fs.readFileSync(callsPath, "utf8")) as unknown;
    prevCalls = isCallLog(j) ? j : null;
  } catch {
    /* first run */
  }
  const callsBody = `${JSON.stringify(recordCalls(prevCalls, storeHistory, Object.keys(storeHistory.series).sort()))}\n`;
  fs.writeFileSync(callsPath, callsBody);
  bytes += callsBody.length;
  // TCGplayer's market price per product (lib/tcg-market.ts), from the import's own TCGplayer read: the chart's dashed line.
  const tcgHistory = JSON.stringify(
    updatePriceHistory(
      readTcgHistory(dir),
      tcgRows(tables.Product as unknown as { id: string; slug: string }[], tables.Offer as unknown as { productId: string; store: string; url: string }[], readTcgMarket(dir), dayOf(new Date())),
      dayOf(new Date()),
    ),
  );
  fs.writeFileSync(path.join(dir, TCG_HISTORY_FILE), tcgHistory);
  bytes += tcgHistory.length;
  // Which sets a store prices in each market (lib/priced-sets.ts): a set's pre-order page and its links exist only there. Written
  // beside data/sets/discovered.json, from the same listed rows, so it rides the same data commit as the snapshot it describes.
  const storeKeys = new Set(STORES.map((s) => s.key));
  const pricedSets = buildPricedSets(
    listed.Product as unknown as { id: string; setCode: string | null }[],
    listed.Offer as unknown as { productId: string; store: string; market: string; priceCents: number | null }[],
    (k) => storeKeys.has(k),
  );
  const pricedPath = path.join(process.cwd(), "data", "sets", "priced.json");
  fs.mkdirSync(path.dirname(pricedPath), { recursive: true });
  fs.writeFileSync(pricedPath, serializePricedSets(pricedSets));
  console.log(`[export] ${Object.keys(pricedSets).length} sets priced by a store somewhere (data/sets/priced.json)`);
  // The eBay quota board (RiftCompare's Empire HQ, src/lib/hq/ebay-quota.ts; Fable review 2026-12-09) reads this site's calls of its
  // newest Pacific quota day from here: { day, calls }. Counts only. Both publishers (the sealed and the eBay import) export it.
  try {
    const last = await prisma.ebayCallDay.findFirst({ orderBy: { day: "desc" }, select: { day: true, total: true } });
    if (last) fs.writeFileSync(path.join(dir, "ebay-usage.json"), `${JSON.stringify({ day: last.day, calls: last.total })}\n`);
  } catch (e) {
    console.warn(`[export] EbayCallDay unreadable (${(e as Error).message.slice(0, 120)}); no ebay-usage.json.`);
  }
  console.log(`[export] wrote ${files.size} files (${(bytes / 1e6).toFixed(1)} MB) to ${path.relative(process.cwd(), dir)}:`, Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error("[export] failed:", e);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
