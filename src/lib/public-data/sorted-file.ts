// Reads a few rows of a data/public/ file without loading the file. SERVER ONLY (node:fs).
//
// offers.json is 27 MB and 64,000 rows. A price pop-up or a product page needs the hundred rows of one product, but the store used to
// read, parse and index the whole file first, once per server instance and again after every new price snapshot: most of the second or
// more a visitor waited for prices (2026-12-25, DECISIONS.md). The export already writes one row per line, sorted by SORT_KEY
// (format.ts), so one key's rows are found by a binary search on the file itself: some 20 small reads, then the rows.
//
// It never guesses: `unusable` (a file in another shape, or one whose sort key is not a plain string) makes the caller load the file whole.
import fs from "node:fs";

const PROBE = 4096;
const CHUNK = 64 * 1024;
const NEWLINE = 0x0a;

export class UnusableFile extends Error {}

type Raw = Record<string, unknown>;

/** `{...},` or `{...}` → the row; `[`, `]` and blank lines → null. */
function parseLine(line: Buffer): Raw | null {
  let end = line.length;
  if (end && line[end - 1] === 0x2c) end--;
  if (!end || line[0] !== 0x7b) {
    const text = line.toString("utf8").trim();
    if (text === "" || text === "[" || text === "]" || text === "[]") return null;
    throw new UnusableFile("a line that is not one row");
  }
  try {
    return JSON.parse(line.toString("utf8", 0, end)) as Raw;
  } catch {
    throw new UnusableFile("a row over several lines");
  }
}

/** UTF-16 order, the order export.ts sorts in. */
const before = (a: string, b: string) => a < b;

export class SortedFile {
  /** Probe position → the first row starting at or after it (the upper levels of the search are the same for every key). */
  private readonly probes = new Map<number, { start: number; key: string } | null>();

  constructor(
    private readonly file: string,
    private readonly field: string,
  ) {}

  /** The rows whose sort key is `value`, in file order. */
  rowsOf(value: string): Raw[] {
    const fd = fs.openSync(this.file, "r");
    try {
      const size = fs.fstatSync(fd).size;
      // The smallest position whose next row's key is not before `value`.
      let lo = 0;
      let hi = size;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        const row = this.probe(fd, size, mid);
        if (row && before(row.key, value)) lo = row.start + 1;
        else hi = mid;
      }
      return this.readFrom(fd, size, lo, value);
    } finally {
      fs.closeSync(fd);
    }
  }

  /** The first row whose line starts at or after `at`. */
  private probe(fd: number, size: number, at: number): { start: number; key: string } | null {
    const held = this.probes.get(at);
    if (held !== undefined) return held;
    let found: { start: number; key: string } | null = null;
    for (const { start, line } of lines(fd, size, at, PROBE)) {
      const row = parseLine(line);
      if (!row) continue;
      found = { start, key: this.keyOf(row) };
      break;
    }
    this.probes.set(at, found);
    return found;
  }

  private readFrom(fd: number, size: number, at: number, value: string): Raw[] {
    const out: Raw[] = [];
    for (const { line } of lines(fd, size, at, CHUNK)) {
      const row = parseLine(line);
      if (!row) continue;
      const key = this.keyOf(row);
      if (key === value) out.push(row);
      else if (before(value, key)) break;
    }
    return out;
  }

  private keyOf(row: Raw): string {
    const key = row[this.field];
    if (typeof key !== "string") throw new UnusableFile(`${this.field} is not text`);
    return key;
  }
}

/** The complete lines that start at or after `at` (a position inside a line belongs to the line before). */
function* lines(fd: number, size: number, at: number, step: number): Generator<{ start: number; line: Buffer }> {
  // From one byte earlier: a line starts at `at` exactly when the byte before it is a newline.
  let pos = at === 0 ? 0 : at - 1;
  let skipping = at !== 0;
  let start = pos;
  let held: Buffer = Buffer.alloc(0);
  while (pos < size) {
    const buf = Buffer.allocUnsafe(Math.min(step, size - pos));
    const n = fs.readSync(fd, buf, 0, buf.length, pos);
    if (!n) break;
    pos += n;
    held = held.length ? Buffer.concat([held, buf.subarray(0, n)]) : buf.subarray(0, n);
    let from = 0;
    for (let nl = held.indexOf(NEWLINE, from); nl !== -1; nl = held.indexOf(NEWLINE, from)) {
      if (skipping) skipping = false;
      else yield { start: start + from, line: held.subarray(from, nl) };
      from = nl + 1;
    }
    held = held.subarray(from);
    start += from;
  }
  if (held.length && !skipping) yield { start, line: held };
}

/**
 * The rows whose text field `field` is `value`, in file order, for a field the file is not sorted by: one read of the bytes and a parse
 * of the matching lines only. A quote inside a value is always escaped in JSON, so `"store":"x"` can only be the field itself.
 */
export function scanRows(file: string, field: string, value: string): Raw[] {
  const buf = fs.readFileSync(file);
  const needle = Buffer.from(`${JSON.stringify(field)}:${JSON.stringify(value)}`);
  const out: Raw[] = [];
  let at = buf.indexOf(needle);
  while (at !== -1) {
    const start = buf.lastIndexOf(NEWLINE, at) + 1;
    const nl = buf.indexOf(NEWLINE, at);
    const end = nl === -1 ? buf.length : nl;
    const row = parseLine(buf.subarray(start, end));
    if (!row) throw new UnusableFile("a match outside a row");
    if (row[field] === value) out.push(row);
    at = nl === -1 ? -1 : buf.indexOf(needle, end);
  }
  return out;
}
