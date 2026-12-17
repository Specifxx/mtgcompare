// Seed data/public/store-history.json (lib/store-history.ts: the STORE-ONLY cheapest in-stock price and in-stock store count per
// product per market) from the offers.json snapshots already in git: every import since 2026-10-22 committed data/public/offers.json
// and products.json, so each day's independent-store prices are real snapshots, not estimates. The last commit of each UTC day wins.
//
//   npx tsx scripts/backfill-store-history.ts      (needs the full history: git fetch --unshallow)
//
// Run once, when the file is introduced (2026-12-17, Market Insights); from then on scripts/export-public-data.ts adds each import's day.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { dayOf, updatePriceHistory, type PriceHistory } from "../src/lib/price-history";
import { STORE_HISTORY_FILE, storeRows, type OfferLike } from "../src/lib/store-history";

const DIR = "data/public";
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });

const log = git("log", "--format=%H %cI", "--", `${DIR}/offers.json`).trim().split("\n").reverse();
const lastOfDay = new Map<number, string>();
for (const line of log) {
  const [hash, when] = line.split(" ");
  lastOfDay.set(dayOf(new Date(when)), hash);
}
let h: PriceHistory | null = null;
for (const [day, hash] of [...lastOfDay].sort((a, b) => a[0] - b[0])) {
  const offers = JSON.parse(git("show", `${hash}:./${DIR}/offers.json`)) as OfferLike[];
  const products = JSON.parse(git("show", `${hash}:./${DIR}/products.json`)) as { id: string; slug: string }[];
  h = updatePriceHistory(h, storeRows(products, offers), day);
  console.log(`${new Date(day * 86_400_000).toISOString().slice(0, 10)} ← ${hash.slice(0, 7)}`);
}
if (!h) throw new Error("no snapshots in git");
fs.writeFileSync(path.join(DIR, STORE_HISTORY_FILE), JSON.stringify(h));
const series = Object.values(h.series).reduce((n, m) => n + Object.keys(m).length, 0);
console.log(`wrote ${STORE_HISTORY_FILE}: ${series} series, ${(fs.statSync(path.join(DIR, STORE_HISTORY_FILE)).size / 1e3).toFixed(0)} KB`);
