import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { bundledDataDir, FILES, serializeRows } from "../src/lib/public-data/format";
import { runPublicQuery } from "../src/lib/public-data/engine";
import { publicDataSource, publicRows, resetPublicData } from "../src/lib/public-data/store";
import { scanRows, SortedFile, UnusableFile } from "../src/lib/public-data/sorted-file";

// Prices are read by product straight from the sorted file, never by loading 64,000 rows for one pop-up (DECISIONS.md, 2026-12-25).

function file(text: string): string {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sorted-")), "rows.json");
  fs.writeFileSync(f, text);
  return f;
}
const cmp = (a: { k: string }, b: { k: string }) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0);

test("finds exactly the rows of each key, whatever the line lengths and neighbours", () => {
  for (const n of [0, 1, 2, 3, 50, 700]) {
    const rows = Array.from({ length: n }, (_, i) => ({ k: `id${(i * 7919) % 97}`, title: `é"${"x".repeat((i * 37) % 9000)}`, store: `s${i % 5}` })).sort(cmp);
    const f = file(serializeRows(rows));
    const sorted = new SortedFile(f, "k");
    for (const k of [...new Set(rows.map((r) => r.k)), "", "id", "id5!", "zzz"]) {
      assert.deepEqual(sorted.rowsOf(k), rows.filter((r) => r.k === k), `${n} rows, key ${k}`);
    }
    assert.deepEqual(scanRows(f, "store", "s3"), rows.filter((r) => r.store === "s3"));
  }
});

test("a title that quotes the field is not a match", () => {
  const rows = [{ k: "a", title: '"store":"x"', store: "y" }, { k: "b", title: "t", store: "x" }];
  assert.deepEqual(scanRows(file(serializeRows(rows)), "store", "x"), [rows[1]]);
});

test("a file in another shape is refused, so the caller loads it whole", () => {
  assert.throws(() => new SortedFile(file(JSON.stringify([{ k: "a" }, { k: "b" }])), "k").rowsOf("a"), UnusableFile);
  assert.throws(() => new SortedFile(file(JSON.stringify([{ k: "a" }, { k: "b" }], null, 2)), "k").rowsOf("a"), UnusableFile);
  assert.throws(() => new SortedFile(file(serializeRows([{ k: 1 }])), "k").rowsOf("a"), UnusableFile);
});

test("the committed offers and eBay listings: every key gives the rows a full load gives", () => {
  for (const [name, field] of [[FILES.Offer, "productId"], [FILES.EbayListing, "feed"]] as const) {
    const f = path.join(bundledDataDir(), name);
    if (!fs.existsSync(f)) continue;
    const by = new Map<string, unknown[]>();
    for (const r of JSON.parse(fs.readFileSync(f, "utf8")) as Record<string, unknown>[]) by.set(r[field] as string, [...(by.get(r[field] as string) ?? []), r]);
    const sorted = new SortedFile(f, field);
    const keys = [...by.keys()];
    for (const k of keys.filter((_, i) => i < 3 || i > keys.length - 4 || i % 11 === 0)) assert.deepEqual(sorted.rowsOf(k), by.get(k), `${name} ${k}`);
  }
});

test("one set's offers, asked for through their product, are the rows a full load gives, without the full load", () => {
  if (!fs.existsSync(path.join(bundledDataDir(), FILES.Offer))) return;
  const code = publicRows("Product").find((p) => p.setCode)?.setCode;
  const ask = (where: object) => runPublicQuery(publicDataSource(), "Offer", "findMany", { where: { store: { not: "tcgplayer" }, ...where }, orderBy: { id: "asc" }, select: { id: true } });
  resetPublicData();
  const scoped = ask({ product: { setCode: code } });
  assert.equal((publicDataSource() as unknown as { rows: Map<string, unknown> }).rows.has("Offer"), false, "the whole offers file was loaded for one set");
  assert.deepEqual(scoped, ask({ AND: [{ product: { setCode: code } }] }));
  assert.deepEqual(ask({ product: { setCode: "no such set" } }), []);
  resetPublicData();
});
