// A product photo that fails must never leave a blank tile (components/ImageFallback.tsx, 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const src = readFileSync("src/components/ImageFallback.tsx", "utf8");

test("the layout mounts the image fallback once", () => {
  assert.equal(readFileSync("src/app/layout.tsx", "utf8").match(/<ImageFallback \/>/g)?.length, 1);
});

test("it also picks up a photo that failed before the script ran, and its mark exists", () => {
  assert.match(src, /document\.images/);
  assert.match(src, /naturalWidth === 0/);
  const mark = src.match(/const MARK = "(.+)"/)![1];
  assert.ok(existsSync(`public${mark}`) || existsSync(`src/app${mark}`), mark);
});
