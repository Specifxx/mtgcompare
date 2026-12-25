// Reads data/public/ (format.ts) into memory for the query engine. SERVER ONLY (node:fs).
//
// The files are bundled with each release (next.config.js outputFileTracingIncludes), and every data export is a commit to main, so
// a release IS a data refresh: for the life of a server instance the files never change, and each is read at most once per instance
// and kept, with lazy per-field indexes (Offer by productId, Product by slug …) built on first use.
//
// The two big files (BIG) are never loaded for one product: until something needs every row, their rows are read by key straight from the
// file (sorted-file.ts), so the first price pop-up on a fresh instance does not wait for 64,000 rows it will not show.
import { inviteOnlyUrl, isInviteOnly } from "../invite-only";
import fs from "node:fs";
import path from "node:path";
import { modelInfo, PUBLIC_MODELS, type ModelName } from "./models";
import type { Row, RowSource } from "./engine";
import { isBlockedStore } from "../blocked-stores";
import { DERIVED_ID, FILES, META_FILE, PUBLIC_DATA_FORMAT, publicDataDir, SORT_KEY, stableId, type PublicDataMeta } from "./format";
import { scanRows, SortedFile, UnusableFile } from "./sorted-file";

/** The files are missing, unreadable or in a format this code does not know. */
export class PublicDataUnavailable extends Error {
  readonly publicDataUnavailable = true;
  constructor(message: string) {
    super(`[public-data] unavailable: ${message}`);
    this.name = "PublicDataUnavailable";
  }
}

function readJson<T>(file: string): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch (err) {
    throw new PublicDataUnavailable(`${path.relative(process.cwd(), file)}: ${(err as Error).message}`);
  }
}

/** Turn a stored row back into what Prisma would return. */
function revive(model: ModelName, raw: Record<string, unknown>, meta: PublicDataMeta): Row {
  const info = modelInfo(model);
  const row: Row = { ...raw };
  if (model === "Offer" && (row.lastSeen === undefined || row.lastSeen === null)) row.lastSeen = meta.seen[String(row.store)] ?? meta.generatedAt;
  for (const f of info.dateFields) {
    const v = row[f];
    if (typeof v === "string") row[f] = new Date(v);
  }
  for (const f of info.scalarFields) if (row[f.name] === undefined) row[f.name] = null;
  if (DERIVED_ID[model]) row.id = stableId(model, row);
  return row;
}

/** The files too big to load for a few rows (27 MB and 8 MB; the others are under 2 MB). */
const BIG: ReadonlySet<ModelName> = new Set(["Offer", "EbayListing"]);
/** More keys than this in one read: loading the file is no dearer. */
const MAX_KEYS = 200;

class FileSource implements RowSource {
  readonly meta: PublicDataMeta;
  private readonly rows = new Map<ModelName, Row[]>();
  private readonly indexes = new Map<string, Map<unknown, Row[]>>();
  /** Rows of a BIG file read by key so far ("Offer.productId" → key → rows). */
  private readonly keyed = new Map<string, Map<string, readonly Row[]>>();
  private readonly sorted = new Map<ModelName, SortedFile>();
  private readonly loadWhole = new Set<ModelName>();

  constructor(private readonly dir: string) {
    const meta = readJson<PublicDataMeta>(path.join(dir, META_FILE));
    if (meta.format !== PUBLIC_DATA_FORMAT) throw new PublicDataUnavailable(`format ${meta.format}, this code reads ${PUBLIC_DATA_FORMAT}`);
    this.meta = meta;
  }

  all(model: ModelName): readonly Row[] {
    let rows = this.rows.get(model);
    if (!rows) {
      const raw = readJson<Record<string, unknown>[]>(path.join(this.dir, FILES[model]));
      rows = this.keep(model, raw);
      this.rows.set(model, rows);
    }
    return rows;
  }

  /** The stored rows a page may see, as Prisma would return them. */
  private keep(model: ModelName, raw: readonly Record<string, unknown>[]): Row[] {
    // A banned store's rows (offers, store stats) never reach a page, even from a data export made before the ban.
    // An invite-only, raffle or lottery offer an older export still holds is never a price either (src/lib/invite-only.ts).
    return raw
      .filter((r) => !isBlockedStore(r.store as string | undefined) && !(model === "Offer" && (inviteOnlyUrl(r.url as string | undefined) || isInviteOnly(r.title as string | undefined))))
      .map((r) => revive(model, r, this.meta));
  }

  /** The same rows byField() finds, read by key from a BIG file that is not loaded; null when it has to be loaded whole. */
  private byKey(model: ModelName, field: string, values: readonly unknown[]): readonly Row[] | null {
    if (!BIG.has(model) || this.rows.has(model) || this.loadWhole.has(model) || values.length > MAX_KEYS) return null;
    if (!values.every((v): v is string => typeof v === "string")) return null;
    const bySort = SORT_KEY[model][0] === field;
    // Another field (Offer.store) costs a pass over the file for each key.
    if (!bySort && values.length !== 1) return null;
    const id = `${model}.${field}`;
    let held = this.keyed.get(id);
    if (!held) this.keyed.set(id, (held = new Map()));
    const file = path.join(this.dir, FILES[model]);
    try {
      const out: (readonly Row[])[] = [];
      for (const v of new Set(values)) {
        let rows = held.get(v);
        if (!rows) {
          let sorted = this.sorted.get(model);
          if (!sorted) this.sorted.set(model, (sorted = new SortedFile(file, SORT_KEY[model][0])));
          rows = this.keep(model, bySort ? sorted.rowsOf(v) : scanRows(file, field, v));
          held.set(v, rows);
        }
        out.push(rows);
      }
      return out.length === 1 ? out[0] : out.flat();
    } catch (err) {
      if (!(err instanceof UnusableFile) && (err as NodeJS.ErrnoException).code === undefined) throw err;
      // Not in the shape the export writes, or unreadable: all() reads it whole, or says it is unavailable.
      this.loadWhole.add(model);
      return null;
    }
  }

  byField(model: ModelName, field: string, values: readonly unknown[]): readonly Row[] {
    const some = this.byKey(model, field, values);
    if (some) return some;
    const key = `${model}.${field}`;
    let index = this.indexes.get(key);
    if (!index) {
      index = new Map();
      for (const r of this.all(model)) {
        const v = r[field] instanceof Date ? (r[field] as Date).getTime() : r[field];
        let list = index.get(v);
        if (!list) index.set(v, (list = []));
        list.push(r);
      }
      this.indexes.set(key, index);
    }
    if (values.length === 1) return index.get(values[0] instanceof Date ? (values[0] as Date).getTime() : values[0]) ?? [];
    const out: Row[] = [];
    for (const v of new Set(values)) out.push(...(index.get(v instanceof Date ? (v as Date).getTime() : v) ?? []));
    return out;
  }
}

const g = globalThis as unknown as { __dexPublicData?: { dir: string; source: FileSource } };

/** The bundled files (throws PublicDataUnavailable when they are missing or in another format). */
export function publicDataSource(): FileSource {
  const dir = publicDataDir();
  if (g.__dexPublicData?.dir !== dir) g.__dexPublicData = { dir, source: new FileSource(dir) };
  return g.__dexPublicData.source;
}

/** Every row of a public model, for the raw-SQL replacements (lib/public-data/raw.ts). */
export function publicRows(model: ModelName): readonly Row[] {
  return publicDataSource().all(model);
}

/** Rows of `model` whose `field` is one of `values`, through the index. */
export function publicRowsBy(model: ModelName, field: string, values: readonly unknown[]): readonly Row[] {
  return publicDataSource().byField(model, field, values);
}

/** Where public reads come from right now, for the x-dex-data header: "files <snapshot time> <source>", or "db" when they cannot be read. */
export function publicDataStatus(): string {
  try {
    const { generatedAt, source } = publicDataSource().meta;
    return `files ${generatedAt} ${source}`;
  } catch {
    return "db";
  }
}

/** Forget the loaded files (tests). */
export function resetPublicData(): void {
  g.__dexPublicData = undefined;
}

export { PUBLIC_MODELS };
