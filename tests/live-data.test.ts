// Live prices without a release (src/lib/public-data/live.ts, owner 2026-12-03): an instance picks up a newer snapshot from the
// live-data branch, keeps the one it serves when GitHub fails, and the import publishes and purges.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { ensureLiveData, ensureSnapshot, isLiveManifest, isNewer, liveDataEnabled, liveStatus, purgeIfNew } from "../src/lib/public-data/live";
import { bundledDataDir, publicDataDir, setLiveDataDir, PUBLIC_DATA_FORMAT } from "../src/lib/public-data/format";

const root = path.join(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

function serve(files: Map<string, Buffer>): Promise<{ base: string; close: () => void; hits: string[] }> {
  const hits: string[] = [];
  const server = http.createServer((req, res) => {
    const p = (req.url ?? "").replace(/\?.*$/, "");
    hits.push(p);
    const body = files.get(p);
    if (!body) {
      res.statusCode = 404;
      return res.end();
    }
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, () => resolve({ base: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close(), hits })));
}

function snapshot(generatedAt: string, stamp: string, product: string) {
  const meta = { format: PUBLIC_DATA_FORMAT, generatedAt, source: "test", counts: {}, seen: {} };
  const products = [{ id: 1, slug: product }];
  const files = new Map<string, Buffer>();
  files.set(`/snap/${stamp}/meta.json.gz`, gzipSync(JSON.stringify(meta)));
  files.set(`/snap/${stamp}/products.json.gz`, gzipSync(JSON.stringify(products)));
  files.set("/manifest.json", Buffer.from(JSON.stringify({ v: 1, format: PUBLIC_DATA_FORMAT, generatedAt, stamp, files: ["meta.json", "products.json"] })));
  return files;
}

test("on by default on Vercel only, never with PUBLIC_DATA_DIR, LIVE_DATA=off wins", () => {
  assert.equal(liveDataEnabled({ VERCEL: "1" }), true);
  assert.equal(liveDataEnabled({}), false);
  assert.equal(liveDataEnabled({ LIVE_DATA: "on" }), true);
  assert.equal(liveDataEnabled({ VERCEL: "1", LIVE_DATA: "off" }), false);
  assert.equal(liveDataEnabled({ VERCEL: "1", PUBLIC_DATA_DIR: "/x" }), false);
});

test("a manifest names only safe relative .json files in this code's format", () => {
  const ok = { v: 1, format: PUBLIC_DATA_FORMAT, generatedAt: "2026-12-03T20:00:00.000Z", stamp: "20261203T200000Z-abc123", files: ["meta.json", "family/family-feed.json"] };
  assert.equal(isLiveManifest(ok), true);
  assert.equal(isLiveManifest({ ...ok, files: ["meta.json", "../../etc/passwd.json"] }), false);
  assert.equal(isLiveManifest({ ...ok, files: ["products.json"] }), false);
  assert.equal(isLiveManifest({ ...ok, format: PUBLIC_DATA_FORMAT + 1 }), false);
  assert.equal(isLiveManifest({ ...ok, stamp: "../x" }), false);
  assert.equal(isNewer("2026-12-03T20:00:00Z", "2026-12-03T14:00:00Z"), true);
  assert.equal(isNewer("2026-12-03T14:00:00Z", "2026-12-03T14:00:00Z"), false);
});

test("an instance swaps in a newer snapshot, ignores an older one and keeps serving when GitHub fails", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "live-"));
  const env = { ...process.env };
  const files = snapshot(new Date(Date.now() + 3600_000).toISOString(), "20991231T000000Z-aaaaaa", "fresh-box");
  const srv = await serve(files);
  try {
    delete process.env.PUBLIC_DATA_DIR;
    process.env.LIVE_DATA = "on";
    process.env.LIVE_DATA_RAW_BASE = srv.base;
    process.env.LIVE_DATA_TMP = tmp;
    setLiveDataDir(undefined);
    await ensureLiveData({ force: true });
    assert.equal(publicDataDir(), path.join(tmp, "public-data-live", "20991231T000000Z-aaaaaa"));
    assert.equal(JSON.parse(fs.readFileSync(path.join(publicDataDir(), "products.json"), "utf8"))[0].slug, "fresh-box");
    assert.equal(liveStatus().from, "live");

    // Same snapshot again: only the manifest is read.
    srv.hits.length = 0;
    await ensureLiveData({ force: true });
    assert.deepEqual(srv.hits, ["/manifest.json"]);
    // Inside CHECK_MS nothing is asked at all.
    srv.hits.length = 0;
    await ensureLiveData();
    assert.deepEqual(srv.hits, []);

    // The publish names a newer snapshot while the manifest is still the old one (GitHub's raw CDN): it is loaded directly.
    const gen2 = new Date(Date.now() + 5400_000).toISOString();
    for (const [k, v] of snapshot(gen2, "20991231T003000Z-cccccc", "named-box")) if (k !== "/manifest.json") files.set(k, v);
    files.set("/snap/20991231T003000Z-cccccc/files.json", Buffer.from(JSON.stringify(["meta.json", "products.json"])));
    await ensureSnapshot("20991231T003000Z-cccccc", gen2);
    assert.equal(publicDataDir(), path.join(tmp, "public-data-live", "20991231T003000Z-cccccc"));
    // A purge names its snapshot: another one is never purged for it.
    assert.match(await purgeIfNew("2026-01-01T00:00:00.000Z"), /^skipped: serving /);

    // A broken file: the served snapshot stays.
    files.set("/manifest.json", Buffer.from(JSON.stringify({ v: 1, format: PUBLIC_DATA_FORMAT, generatedAt: new Date(Date.now() + 7200_000).toISOString(), stamp: "20991231T010000Z-bbbbbb", files: ["meta.json"] })));
    await ensureLiveData({ force: true });
    assert.equal(publicDataDir(), path.join(tmp, "public-data-live", "20991231T003000Z-cccccc"));
    assert.match(liveStatus().check, /failed/);
  } finally {
    srv.close();
    setLiveDataDir(undefined);
    for (const k of ["LIVE_DATA", "LIVE_DATA_RAW_BASE", "LIVE_DATA_TMP", "PUBLIC_DATA_DIR"]) {
      if (env[k] === undefined) delete process.env[k];
      else process.env[k] = env[k];
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  assert.equal(publicDataDir(), process.env.PUBLIC_DATA_DIR || bundledDataDir());
});

test("every public read waits for the live check, and the CDN-held responses carry the purged tag", () => {
  const route = read("src/lib/public-data/route.ts");
  assert.equal((route.match(/await ensureLiveData\(\)/g) ?? []).length, 2);
  assert.match(read("next.config.js"), /key: "Vercel-Cache-Tag", value: "prices"/);
  assert.match(read("src/lib/public-data/live.ts"), /LIVE_CACHE_TAG = "prices"/);
});

test("both imports publish live, only one sealed run a day is a release, and freshness reads the live site", () => {
  for (const wf of ["sealed-import.yml", "ebay-import.yml"]) assert.match(read(`.github/workflows/${wf}`), /bash scripts\/publish-live-data\.sh/);
  assert.match(read(".github/workflows/sealed-import.yml"), /github\.event\.schedule == '47 20 \* \* \*'\) && !inputs\.prices_only && 'release' \|\| ''/);
  assert.match(read(".github/workflows/freshness.yml"), /\/api\/live-data"/);
});

test("publish-live-data.sh packs data/public into a manifest and gzipped files", { skip: !fs.existsSync(path.join(root, "data/public/meta.json")) }, () => {
  const sh = read("scripts/publish-live-data.sh");
  assert.match(sh, /push -q -f "\$REMOTE" live-data:live-data/);
  assert.match(sh, /api\/live-data\?purge=1&gen=/);
  assert.match(sh, /snap\/\$STAMP\/files\.json/);
  // The packing half runs locally: stop before the push by giving it no remote.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pub-"));
  fs.mkdirSync(path.join(dir, "data/public/family"), { recursive: true });
  fs.writeFileSync(path.join(dir, "data/public/meta.json"), JSON.stringify({ format: PUBLIC_DATA_FORMAT, generatedAt: "2026-12-03T20:47:00.000Z" }));
  fs.writeFileSync(path.join(dir, "data/public/family/family-feed.json"), "[]");
  execFileSync("git", ["init", "-q"], { cwd: dir });
  let out = "";
  try {
    execFileSync("bash", [path.join(root, "scripts/publish-live-data.sh")], { cwd: dir, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    out = String((e as { stdout?: string }).stdout ?? "");
  }
  assert.match(out, /2026-12-03T20:47:00.000Z as 20261203T204700Z-[0-9a-f]{6}: 2 files/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("only the sealed runs purge the CDN, and share images are never purged (Vercel cost pass, 18 Dec 2026)", () => {
  assert.match(read(".github/workflows/ebay-import.yml"), /LIVE_DATA_PURGE: "0"/);
  assert.doesNotMatch(read(".github/workflows/sealed-import.yml"), /LIVE_DATA_PURGE: "0"/);
  assert.match(read("next.config.js"), /source: "\/:path\(\(\?!_next\/\|og\/\)\.\*\)"/);
});
