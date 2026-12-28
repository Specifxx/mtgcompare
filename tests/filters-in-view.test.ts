// A row of filter or list pills never runs off the side of a phone without a "More" button (a visitor, 2026-12-28: the filters at the
// top were hard to reach; DECISIONS.md). Every such row sits in components/MoreRow.tsx.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROW = /className=(?:"|\{`)(?:-mt-4 )?(?:scroller type-row|scroller lc-chips"|deck-row|filter"|scroller -mx-4 [^"]*sm:flex-wrap)/;
// Rows a phone never shows as they are (hidden there, or wrapped by the style sheet).
const FINE = ["CatPills.tsx", "LinePills.tsx"];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));
}

test("every sideways row of filters ends in a More button", () => {
  let rows = 0;
  for (const f of files("src")) {
    if (FINE.some((x) => f.endsWith(x))) continue;
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (!ROW.test(line)) return;
      rows++;
      assert.match(lines[i - 1] ?? "", /<MoreRow/, `${f}:${i + 1} is a sideways row without MoreRow`);
    });
  }
  assert.ok(rows > 0);
});
