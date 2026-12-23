import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative } from "node:path";

// The link pictures drawn on request read their typeface and photos from disk. Next packs such a file with a function by itself only
// when it can follow the read, and through code several functions share it often cannot: the function then answers with an error on
// Vercel, while every test and a local run are fine (DECISIONS.md, 2026-12-23). So each file is named in next.config.js.

const require = createRequire(import.meta.url);
const picomatch = require("next/dist/compiled/picomatch") as (glob: string, options?: object) => (path: string) => boolean;
const { normalizeAppPath } = require("next/dist/shared/lib/router/utils/app-paths") as { normalizeAppPath: (route: string) => string };
const packed: Record<string, string[]> = require("../next.config.js").experimental.outputFileTracingIncludes;

const filesIn = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? filesIn(join(dir, name)) : [join(dir, name)]));

/** The source files a module reaches, itself included. */
function reached(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, to] of readFileSync(file, "utf8").matchAll(/(?:from|import)\s*\(?\s*"((?:@\/|\.)[^"]*)"/g)) {
    const path = to.startsWith("@/") ? join("src", to.slice(2)) : join(dirname(file), to);
    const found = [path, `${path}.ts`, `${path}.tsx`, join(path, "index.ts"), join(path, "index.tsx")].find((p) => /\.tsx?$/.test(p) && existsSync(p));
    if (found) reached(found, seen);
  }
  return seen;
}

/** The typefaces and photos that code opens by a path of the project. A name put together while it runs is one that the code spells out. */
function opened(code: string): string[] {
  return [...code.matchAll(/join\(process\.cwd\(\), ([^()]+)\)/g)].flatMap(([, parts]) => {
    const pattern = parts.split(",").map((part) => part.trim().match(/^"(.*)"$/)?.[1] ?? "*").join("/");
    const root = pattern.split("/")[0];
    if (root === "data" || root === "*" || !existsSync(root)) return [];
    return filesIn(root).filter((file) => picomatch(pattern)(file) && (!pattern.includes("*") || code.includes(`"${basename(file)}"`)));
  });
}

test("every typeface and photo a drawn picture opens is packed with it", () => {
  let pictures = 0;
  for (const route of filesIn("src/app").filter((file) => /\/(route|opengraph-image|twitter-image)\.tsx?$/.test(file))) {
    const code = [...reached(route)].map((file) => readFileSync(file, "utf8")).join("\n");
    if (!code.includes('from "next/og"')) continue;
    const address = normalizeAppPath(`app/${relative("src/app", route).replace(/\.tsx?$/, "")}`);
    const globs = Object.entries(packed).flatMap(([key, list]) => (picomatch(key, { dot: true, contains: true })(address) ? list : []));
    for (const file of opened(code)) {
      assert.ok(globs.some((glob) => picomatch(glob.replace("./", ""))(file)), `${address} opens ${file}: name it in outputFileTracingIncludes (next.config.js)`);
      pictures++;
    }
  }
  assert.ok(pictures >= 10, `only ${pictures} files found: this test no longer sees what the pictures open`);
});
