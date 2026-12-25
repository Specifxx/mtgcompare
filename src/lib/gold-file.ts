// The Gold tools' prepared files (lib/gold-tools.ts), one per market: data/public/gold-<MARKET>.json, written by
// scripts/export-public-data.ts from the store-only history and today's store rows, so they travel (and go live) with the prices
// they come from. Independent stores' own prices only: storeRows and buildGold leave every marketplace out. Server-only (fs).
import fs from "node:fs";
import path from "node:path";
import { publicDataDir } from "./public-data/format";
import { goldFile, goldRows, isGoldFile, type GoldFile, type GoldMeta } from "./gold-tools";
import type { PriceHistory } from "./price-history";
import { REGION_LIST } from "./regions";
import { SET_BY_CODE } from "./sets";
import { NOT_A_STORE, type OfferLike } from "./store-history";
import { STORE_BY_KEY } from "./stores";

const MIN = { single: 200, sealed: 500 };
const nameOf = (market: string) => `gold-${market}.json`;

interface ProductLike { id: string; slug: string; name: string; setCode: string | null; imageUrl: string | null }

/** Every market's file from today's tables. */
export function buildGold(h: PriceHistory, products: readonly ProductLike[], offers: readonly OfferLike[]): GoldFile[] {
  const meta = new Map<string, GoldMeta>();
  const slugOf = new Map<string, string>();
  for (const p of products) {
    slugOf.set(p.id, p.slug);
    meta.set(p.slug, { name: p.name, href: `/:r/p/${p.slug}`, img: p.imageUrl, set: (p.setCode && SET_BY_CODE.get(p.setCode)?.name) || null, kind: "sealed" });
  }
  const today = new Map<string, Map<string, Map<string, number>>>();
  for (const o of offers) {
    const slug = slugOf.get(o.productId);
    const store = STORE_BY_KEY.get(o.store)?.name;
    if (!slug || !store || !o.inStock || NOT_A_STORE.test(o.store) || !o.priceCents || o.priceCents <= 0) continue;
    const m = today.get(o.market) ?? today.set(o.market, new Map()).get(o.market)!;
    const by = m.get(slug) ?? m.set(slug, new Map()).get(slug)!;
    by.set(store, Math.min(by.get(store) ?? Infinity, o.priceCents));
  }
  return REGION_LIST.flatMap((r) => {
    const mine = today.get(r.market) ?? new Map<string, Map<string, number>>();
    const rows = goldRows(h, r.market, (slug) => meta.get(slug) ?? null, mine, MIN);
    if (rows.length < 5) return [];
    return [goldFile(r.market, r.currency, new Date(h.through * 86_400_000).toISOString().slice(0, 10), h.through - h.since + 1, rows, mine)];
  });
}

/** Writes the files and returns their size. */
export function writeGold(files: readonly GoldFile[], dir = publicDataDir()): number {
  let bytes = 0;
  for (const f of files) {
    const body = JSON.stringify(f);
    fs.writeFileSync(path.join(dir, nameOf(f.market)), body);
    bytes += body.length;
  }
  return bytes;
}

const memo = new Map<string, { mtimeMs: number; f: GoldFile | null }>();

/** One market's file, or null when there is none (the page then says the history is still being built). */
export function readGold(market: string, dir = publicDataDir()): GoldFile | null {
  if (!/^[A-Z]{2}$/.test(market)) return null;
  const file = path.join(dir, nameOf(market));
  try {
    // By time: new prices go live into another folder without a release (lib/public-data/live.ts).
    const { mtimeMs } = fs.statSync(file);
    const had = memo.get(file);
    if (had?.mtimeMs === mtimeMs) return had.f;
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
    const f = isGoldFile(j) ? j : null;
    memo.set(file, { mtimeMs, f });
    return f;
  } catch {
    return null;
  }
}
