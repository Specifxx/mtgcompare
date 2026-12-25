// LIVE PRICES WITHOUT A RELEASE (owner, 2026-12-03: "is it possible to make it dynamic and not have a release that causes the
// prices to update"). SERVER ONLY.
//
// Every import still exports data/public/ and commits it to main (a build bundles it, so a fresh instance always has a snapshot),
// and ALSO force-pushes the same files, gzipped, to the `live-data` branch of this public repo (scripts/publish-live-data.sh):
//
//   live-data/manifest.json                 { v, format, generatedAt, stamp, files }
//   live-data/snap/<stamp>/<file>.gz        every file under data/public/, gzipped (about 5 MB in all)
//
// A running instance checks the manifest at most once every CHECK_MS, from routeQuery/routeRaw (every public read awaits it, so a
// page that renders after a check always reads the newest snapshot). When the manifest names a newer snapshot than the one being
// served, the files are downloaded into /tmp, checked (meta.json parses, same format) and swapped in with setLiveDataDir(): the
// file source (store.ts), the price history and TCGplayer readers all follow publicDataDir(). Anything that fails keeps the
// snapshot already served: a GitHub hiccup never empties a page.
//
// The pages sit in Vercel's CDN for a day (next.config.js), tagged LIVE_CACHE_TAG. After the import publishes, the workflow waits
// for GitHub's raw CDN to serve the new manifest and calls /api/live-data?purge=1, which loads the new snapshot and marks that
// tag stale (invalidateByTag): each page re-renders on its next visit (stale-while-revalidate, the visitor never waits) with
// the new prices. No build, no ISR write.
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { bundledDataDir, META_FILE, PUBLIC_DATA_FORMAT, publicDataDir, setLiveDataDir, type PublicDataMeta } from "./format";

export const LIVE_DATA_BRANCH = "live-data";
export const LIVE_RAW_BASE = "https://raw.githubusercontent.com/Specifxx/mtgcompare";
/** The cache tag every CDN-held page and API answer carries (next.config.js); purged when new prices are live. */
export const LIVE_CACHE_TAG = "prices";
/** How often an instance asks GitHub whether a newer snapshot exists. */
export const CHECK_MS = 2 * 60 * 1000;
/** A purge is honoured only for a snapshot this young (the workflow calls it minutes after publishing). */
export const PURGE_WINDOW_MS = 90 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20_000;
/** A visitor waits for the manifest (a few hundred bytes): a slow GitHub costs them this at most, and the next check is CHECK_MS away. */
const MANIFEST_TIMEOUT_MS = 3_000;
// Off the main thread: unpacking 27 MB of offers in place held up every other visitor of the same instance (2026-12-25).
const unpack = promisify(gunzip);

export interface LiveManifest {
  v: 1;
  format: number;
  generatedAt: string;
  stamp: string;
  files: string[];
}

export interface LiveStatus {
  /** generatedAt of the snapshot this instance serves. */
  served: string | null;
  /** "live" when it came from the live-data branch, "bundled" when it is the build's own copy. */
  from: "live" | "bundled";
  /** What the last manifest check said, or why it could not tell. */
  check: string;
  checkedAt: string | null;
}

type State = { checkedAt: number; inflight: Promise<void> | null; check: string; purged: Set<string> };
const g = globalThis as unknown as { __publicDataLive?: State };
const state = (): State => (g.__publicDataLive ??= { checkedAt: 0, inflight: null, check: "not checked", purged: new Set() });

/** On by default on Vercel; LIVE_DATA=off turns it off, LIVE_DATA=on turns it on elsewhere. Never with PUBLIC_DATA_DIR (tests, scripts). */
export function liveDataEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.PUBLIC_DATA_DIR) return false;
  const v = (env.LIVE_DATA || "").trim().toLowerCase();
  if (v === "off" || v === "0") return false;
  return v === "on" || v === "1" || env.VERCEL === "1";
}

function rawBase(): string {
  return (process.env.LIVE_DATA_RAW_BASE || `${LIVE_RAW_BASE}/${LIVE_DATA_BRANCH}`).replace(/\/+$/, "");
}

function readMeta(dir: string): PublicDataMeta | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, META_FILE), "utf8")) as PublicDataMeta;
  } catch {
    return null;
  }
}

/** The snapshot time of what publicDataDir() serves now. */
export function servedGeneratedAt(): string | null {
  return readMeta(publicDataDir())?.generatedAt ?? null;
}

/** A manifest this code can load: right shape, our format, safe relative paths only. */
export function isLiveManifest(x: unknown): x is LiveManifest {
  const m = x as LiveManifest;
  return (
    !!m &&
    m.v === 1 &&
    m.format === PUBLIC_DATA_FORMAT &&
    typeof m.generatedAt === "string" &&
    Number.isFinite(Date.parse(m.generatedAt)) &&
    typeof m.stamp === "string" &&
    /^[0-9A-Za-z-]{1,40}$/.test(m.stamp) &&
    Array.isArray(m.files) &&
    m.files.includes(META_FILE) &&
    m.files.every((f) => typeof f === "string" && /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.json$/.test(f))
  );
}

/** True when `candidate` is strictly newer than `current` (null: nothing served yet). */
export function isNewer(candidate: string, current: string | null): boolean {
  if (!current) return true;
  return Date.parse(candidate) > Date.parse(current);
}

/**
 * One uncached GET over node's own client, never `fetch`. Next patches fetch, and a `cache: "no-store"` fetch while a statically
 * prerendered page or sitemap regenerates makes Next throw "Page changed from static to dynamic at runtime": the visitor (Google
 * and Bing included) got HTTP 500 until another request had already done this check (found 2026-12-22; tests/live-data-static.test.ts).
 */
function get(url: string, signal: AbortSignal): Promise<Buffer> {
  const where = url.replace(/\?.*$/, "");
  return new Promise((resolve, reject) => {
    const client = url.startsWith("http://") ? http : https;
    const req = client.get(url, { signal, headers: { "user-agent": "live-data" } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`${where}: HTTP ${res.statusCode}`));
        return;
      }
      const parts: Buffer[] = [];
      res.on("data", (c: Buffer) => parts.push(c));
      res.on("end", () => (res.complete ? resolve(Buffer.concat(parts)) : reject(new Error(`${where}: cut off`))));
      res.on("error", reject);
    });
    req.on("error", reject);
  });
}

function liveRoot(): string {
  return path.join(process.env.LIVE_DATA_TMP || "/tmp", "public-data-live");
}

async function load(m: LiveManifest, signal: AbortSignal): Promise<string> {
  const dir = path.join(liveRoot(), m.stamp);
  const tmp = `${dir}.part-${process.pid}-${Date.now()}`;
  fs.mkdirSync(tmp, { recursive: true });
  try {
    // A few at a time: offers.json is most of the 5 MB.
    const queue = [...m.files];
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const gz = await get(`${rawBase()}/snap/${m.stamp}/${f}.gz`, signal);
        const out = path.join(tmp, f);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        await fs.promises.writeFile(out, gz.length > 2 && gz[0] === 0x1f && gz[1] === 0x8b ? await unpack(gz) : gz);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const meta = readMeta(tmp);
    if (!meta || meta.format !== PUBLIC_DATA_FORMAT || meta.generatedAt !== m.generatedAt) throw new Error("downloaded meta.json does not match the manifest");
    fs.rmSync(dir, { recursive: true, force: true });
    fs.renameSync(tmp, dir);
  } catch (err) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
  // Keep /tmp small: only the snapshot now served survives (a render still reading an older one has its rows in memory).
  for (const name of fs.readdirSync(liveRoot())) if (name !== m.stamp && !name.includes(".part-")) fs.rmSync(path.join(liveRoot(), name), { recursive: true, force: true });
  return dir;
}

async function check(): Promise<void> {
  const s = state();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS);
  try {
    const raw = await get(`${rawBase()}/manifest.json?t=${Date.now()}`, AbortSignal.any([ac.signal, AbortSignal.timeout(MANIFEST_TIMEOUT_MS)]));
    const m = JSON.parse(raw.toString("utf8")) as unknown;
    if (!isLiveManifest(m)) {
      s.check = "manifest not readable by this code";
      return;
    }
    const current = servedGeneratedAt();
    if (!isNewer(m.generatedAt, current)) {
      s.check = `up to date (${m.generatedAt})`;
      return;
    }
    const dir = await load(m, ac.signal);
    setLiveDataDir(dir);
    s.check = `loaded ${m.generatedAt}`;
    console.log(`[live-data] serving ${m.generatedAt} (was ${current ?? "nothing"})`);
  } catch (err) {
    s.check = `failed: ${(err as Error).message}`;
    console.warn(`[live-data] check failed, keeping ${servedGeneratedAt() ?? "the bundle"}: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Make sure this instance serves the newest published snapshot (at most one manifest read per CHECK_MS; concurrent callers share
 * it). Never throws. `force` checks now whatever the clock says.
 */
export async function ensureLiveData(opts: { force?: boolean } = {}): Promise<void> {
  if (!liveDataEnabled()) return;
  const s = state();
  if (s.inflight) return s.inflight;
  if (!opts.force && Date.now() - s.checkedAt < CHECK_MS) return;
  s.checkedAt = Date.now();
  s.inflight = check().finally(() => {
    s.inflight = null;
  });
  return s.inflight;
}

export function liveStatus(): LiveStatus {
  const s = state();
  const dir = publicDataDir();
  return {
    served: servedGeneratedAt(),
    from: dir === bundledDataDir() ? "bundled" : "live",
    check: s.check,
    checkedAt: s.checkedAt ? new Date(s.checkedAt).toISOString() : null,
  };
}

/**
 * Load one named snapshot now (the publish script's purge call names it), so the instance that answers it never re-reads a manifest
 * GitHub's raw CDN still holds for a few minutes. Only a newer snapshot than the one served, and only when the downloaded
 * meta.json carries exactly `generatedAt`.
 */
export async function ensureSnapshot(stamp: string, generatedAt: string): Promise<void> {
  if (!liveDataEnabled()) return;
  const m = { v: 1 as const, format: PUBLIC_DATA_FORMAT, generatedAt, stamp, files: [] as string[] };
  if (!isLiveManifest({ ...m, files: [META_FILE] }) || !isNewer(generatedAt, servedGeneratedAt())) return;
  const s = state();
  if (s.inflight) await s.inflight;
  if (!isNewer(generatedAt, servedGeneratedAt())) return;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS);
  try {
    // The file list comes from the snapshot's own manifest copy (snap/<stamp>/files.json): a new path, never cached stale.
    const files = JSON.parse((await get(`${rawBase()}/snap/${stamp}/files.json`, ac.signal)).toString("utf8")) as unknown;
    const manifest = { ...m, files: files as string[] };
    if (!isLiveManifest(manifest)) throw new Error(`snap/${stamp}/files.json is not a file list this code reads`);
    const dir = await load(manifest, ac.signal);
    setLiveDataDir(dir);
    s.check = `loaded ${generatedAt} (named by the publish)`;
    console.log(`[live-data] serving ${generatedAt} (named by the publish)`);
  } catch (err) {
    s.check = `failed: ${(err as Error).message}`;
    console.warn(`[live-data] named snapshot ${stamp} failed: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Mark every CDN-held page stale so it re-renders with the snapshot just loaded. Only when this instance serves exactly the
 * snapshot the publish named (`generatedAt`), younger than PURGE_WINDOW_MS, and once per snapshot per instance, so the public
 * route that calls it cannot be used to empty the cache at will.
 */
export async function purgeIfNew(generatedAt?: string): Promise<string> {
  const served = servedGeneratedAt();
  if (!served || liveStatus().from !== "live") return "skipped: serving the bundle";
  if (generatedAt && served !== generatedAt) return `skipped: serving ${served}, not ${generatedAt}`;
  if (Date.now() - Date.parse(served) > PURGE_WINDOW_MS) return "skipped: snapshot older than the purge window";
  const s = state();
  if (s.purged.has(served)) return `already purged for ${served}`;
  try {
    const { invalidateByTag } = await import("@vercel/functions");
    await invalidateByTag(LIVE_CACHE_TAG);
    s.purged.add(served);
    return `purged ${LIVE_CACHE_TAG} for ${served}`;
  } catch (err) {
    return `purge failed: ${(err as Error).message}`;
  }
}
