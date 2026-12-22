import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Every button class the pages name has a style (2026-12-22). SaleDeals used `btn-secondary`, a class of a sister site: "Show more" and
// the email box's button on the sale pages were plain text. A class nobody defined fails silently.
const files = (dir: string, ext: RegExp): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), ext) : ext.test(e.name) ? [path.join(dir, e.name)] : []));

test("no button class is used without a style", () => {
  // Without the `:is(…)` groups: those add a focus ring or a hover to a button, they never draw one.
  const css = files("src", /\.css$/).map((f) => fs.readFileSync(f, "utf8")).join("\n").replace(/:is\([^)]*\)/g, "");
  const missing: string[] = [];
  for (const f of files("src", /\.tsx$/)) {
    for (const [, cls] of fs.readFileSync(f, "utf8").matchAll(/["'`\s]((?:fm-)?btn(?:-[a-z0-9]+)*)(?=["'`\s])/g)) {
      if (!new RegExp(`\\.${cls}(?![\\w-])[^{}]*\\{[^}]`).test(css)) missing.push(`${f}: ${cls}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test("a Buy button keeps a filled or outlined shape: its rule starts from .btn", () => {
  const css = fs.readFileSync("src/app/globals.css", "utf8");
  for (const cls of ["btn-primary", "btn-soft", "btn-ghost"]) assert.match(css, new RegExp(`\\.${cls} \\{\\s*@apply btn [^;]*\\bbg-`), cls);
});
