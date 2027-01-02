// Server-side reads of the daily reference prices (scripts/buylist.ts → data/ref-prices/). Card pages only; no network, no database.
import fs from "node:fs";
import path from "node:path";
import { refFresh, type CardRef, type RefFile, type RefMeta } from "./ref-prices";

const DIR = () => path.join(process.env.MTG_DATA_DIR || path.join(process.cwd(), "data"), "ref-prices");
const memo = new Map<string, unknown>();
function read<T>(file: string, fallback: T): T {
  if (memo.has(file)) return memo.get(file) as T;
  let v = fallback;
  try {
    v = JSON.parse(fs.readFileSync(path.join(DIR(), file), "utf8")) as T;
  } catch {
    // No file yet: the table shows TCGplayer alone.
  }
  memo.set(file, v);
  return v;
}

/** Card Kingdom's and Cardmarket's prices for one card; a source whose last good read is too old is left out. */
export function refFor(setSlug: string, tcgId: number, now: number = Date.now()): CardRef {
  const meta = read<RefMeta | null>("meta.json", null);
  if (!meta || !/^[a-z0-9-]+$/.test(setSlug)) return {};
  const r = read<RefFile>(`sets/${setSlug}.json`, {})[tcgId];
  if (!r) return {};
  return { ...(r.ck && refFresh(meta.ck, now) ? { ck: r.ck } : {}), ...(r.cm && refFresh(meta.cm, now) ? { cm: r.cm } : {}) };
}

/** When Card Kingdom's and Cardmarket's prices were last read, for a page that says so; "" when they are too old to show. */
export function refReadAt(now: number = Date.now()): { ck: string; cm: string } {
  const meta = read<RefMeta | null>("meta.json", null);
  return { ck: meta && refFresh(meta.ck, now) ? meta.ck : "", cm: meta && refFresh(meta.cm, now) ? meta.cm : "" };
}
