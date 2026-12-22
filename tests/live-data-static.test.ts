// The live price check runs inside statically prerendered pages and sitemaps when they regenerate. A `no-store` fetch there makes
// Next answer HTTP 500 ("Page changed from static to dynamic at runtime"), which Google and Bing met on sitemaps and hub pages
// until 2026-12-22. The check must stay on node's own http client.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { ensureLiveData, liveStatus } from "../src/lib/public-data/live";

const SRC = fs.readFileSync(path.join(__dirname, "../src/lib/public-data/live.ts"), "utf8");

test("the live price check never uses Next's patched fetch", () => {
  assert.doesNotMatch(SRC, /\bfetch\(/);
});

test("the check reads the manifest without touching global fetch, and a failure never throws", async () => {
  let hits = 0;
  const server = http.createServer((_req, res) => {
    hits++;
    res.statusCode = 503;
    res.end("no");
  });
  await new Promise<void>((r) => server.listen(0, () => r()));
  const saved = { ...process.env };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    throw new Error("global fetch used");
  }) as typeof fetch;
  try {
    delete process.env.PUBLIC_DATA_DIR;
    process.env.LIVE_DATA = "on";
    process.env.LIVE_DATA_RAW_BASE = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    process.env.LIVE_DATA_TMP = fs.mkdtempSync(path.join(os.tmpdir(), "live-data-"));
    await ensureLiveData({ force: true });
    assert.equal(hits, 1);
    assert.match(JSON.stringify(liveStatus()), /HTTP 503/);
  } finally {
    globalThis.fetch = realFetch;
    process.env = saved;
    server.close();
  }
});
