// Server-side reads of the daily buylist files (scripts/buylist.ts → data/buylist/). Card pages only; no network, no database.
import fs from "node:fs";
import path from "node:path";
import { buylistFresh, type BuylistFile, type BuylistMeta, type BuyRow } from "./buylist";

const DIR = () => path.join(process.env.MTG_DATA_DIR || path.join(process.cwd(), "data"), "buylist");
const memo = new Map<string, unknown>();
function read<T>(file: string, fallback: T): T {
  if (memo.has(file)) return memo.get(file) as T;
  let v = fallback;
  try {
    v = JSON.parse(fs.readFileSync(path.join(DIR(), file), "utf8")) as T;
  } catch {
    // No file yet: the block is simply absent.
  }
  memo.set(file, v);
  return v;
}

export function readBuylistMeta(): BuylistMeta | null {
  return read<BuylistMeta | null>("meta.json", null);
}

/** Card Kingdom's rows for one card, or [] when there are none or the last good read is too old to show. */
export function buyRowsFor(setSlug: string, cardSlug: string, now: number = Date.now()): { rows: BuyRow[]; readAt: string } {
  const meta = readBuylistMeta();
  if (!meta || !buylistFresh(meta.readAt, now) || !/^[a-z0-9-]+$/.test(setSlug)) return { rows: [], readAt: "" };
  return { rows: read<BuylistFile>(`sets/${setSlug}.json`, {})[cardSlug] ?? [], readAt: meta.readAt };
}
