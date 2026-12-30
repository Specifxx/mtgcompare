// One-off (never merged): which in-stock products do the shops we read sell in Magic collections we do not read?
import { mkdirSync, writeFileSync } from "node:fs";
import { CONVENTIONAL_MAGIC, isMagicCollection, rankCollections, readShopifyCollection, readWooCategory, sitemapCollections, wooCategories, type CollectionRead } from "../src/lib/feeds";
import { rowsFromReads } from "../src/lib/importer";
import { REQUEST_DELAY_MS, sleep } from "../src/lib/scrape-http";
import { identify, isIdentity } from "../src/lib/sealed-title";
import { feedCountry, STORES, type StoreConfig } from "../src/lib/stores";

const PAGES = 6;
const out: unknown[] = [];
const save = () => { mkdirSync("research", { recursive: true }); writeFileSync(`research/coverage-${(process.env.SHARD ?? "0/1").split("/")[0]}.json`, JSON.stringify(out)); };
const live = (s: StoreConfig, r: CollectionRead[]) => new Map(rowsFromReads(s, r).filter((x) => x.inStock).map((x) => [x.identity.groupKey, x]));

async function one(s: StoreConfig) {
  const rec: Record<string, unknown> = { key: s.key, market: s.market, platform: s.platform, collections: s.collections };
  const t0 = Date.now();
  const own: CollectionRead[] = [], extra: CollectionRead[] = [];
  try {
    let read: (h: string) => Promise<CollectionRead>;
    let more: string[] = [];
    if (s.platform === "shopify") {
      read = async (h) => { await sleep(REQUEST_DELAY_MS); return readShopifyCollection(s.base, h, { country: feedCountry(s), maxPages: PAGES }); };
      for (const h of s.collections) own.push(await read(h));
      const site = await sitemapCollections(s.base);
      rec.sitemap = site.length;
      more = [...rankCollections(site).slice(0, 10), ...CONVENTIONAL_MAGIC];
    } else {
      const cats = await wooCategories(s.base);
      const ids = new Map(cats.map((c) => [c.slug, c.id]));
      rec.sitemap = cats.length;
      read = async (h) => { await sleep(REQUEST_DELAY_MS); return readWooCategory(s.base, h, ids, PAGES); };
      for (const h of s.collections) own.push(await read(h));
      more = [...rankCollections(cats.map((c) => c.slug)).slice(0, 10), "search:magic the gathering"];
    }
    for (const h of [...new Set(more)].filter((h) => !s.collections.includes(h))) {
      extra.push(await read(h));
      if (extra.length >= 14) break;
    }
  } catch (e) { rec.error = String((e as Error).message ?? e); }
  const shape = (l: CollectionRead[]) => l.map((r) => [r.handle, r.ok, r.products.length, live(s, [r]).size]);
  const mine = live(s, own), all = live(s, [...own, ...extra]);
  rec.own = shape(own); rec.extra = shape(extra).filter((x) => x[2]);
  rec.live = mine.size;
  rec.missing = [...all].filter(([k]) => !mine.has(k)).map(([k, x]) => ({ k, t: x.title, c: x.priceCents, u: x.url, in: extra.filter((r) => r.products.some((p) => p.title === x.title)).map((r) => r.handle) }));
  // In-stock listings of Magic collections that no rule places: read by eye for lost titles.
  const refused = new Map<string, string>();
  for (const r of [...own, ...extra]) if (isMagicCollection(r.handle)) for (const p of r.products) {
    if (!p.variants.some((v) => v.available)) continue;
    const id = identify(p.title, { strict: false, market: s.market, options: p.variants.map((v) => v.title) });
    if (!isIdentity(id) && ["no-set", "vague", "unclassified"].includes(id)) refused.set(p.title, id);
  }
  rec.refused = [...refused].slice(0, 60);
  rec.ms = Date.now() - t0;
  return rec;
}

async function main() {
  const [shard, shards] = (process.env.SHARD ?? "0/1").split("/").map(Number);
  const q = STORES.filter((s) => s.platform === "shopify" || s.platform === "woocommerce").filter((_, n) => n % shards === shard);
  let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < q.length) {
      const s = q[i++];
      const r = (await Promise.race([one(s), sleep(240_000).then(() => ({ key: s.key, market: s.market, error: "timeout" }))])) as { key: string; live?: number; missing?: unknown[]; error?: string };
      out.push(r);
      console.log(`${out.length}/${q.length} ${r.key} live ${r.live ?? "-"} missing ${r.missing?.length ?? "-"} ${r.error ?? ""}`);
      if (out.length % 25 === 0) save();
    }
  }));
  save();
  process.exit(0);
}
main();
