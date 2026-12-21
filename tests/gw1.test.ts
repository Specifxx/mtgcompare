import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { goesWithPicks, GOES_WITH_MAX } from "../src/components/GoesWith";
import { XP_TESTS } from "../src/lib/xp";
import { PLACEMENTS } from "../src/lib/affiliate";

const tile = (slug: string, name: string, extra: Record<string, unknown> = {}) => ({ slug, name, imageUrl: "https://x/i.jpg", priceCents: 5000, url: "https://www.tcgplayer.com/product/1", ...extra });

// gw1 (owner, 2026-12-21): "Goes with this" under the price table, this set's case, box or bundle on TCGplayer.
test("gw1: cases first, then boxes, then bundles; never a single or this product; 2 to 4 or nothing", () => {
  const picks = goesWithPicks(
    [
      tile("pack", "Set Booster Pack"),
      tile("etb", "Set Elite Trainer Box"),
      tile("self", "Set Booster Bundle"),
      tile("card", "Chase Card ex", { kind: "single" }),
      tile("case", "Set Booster Box Case"),
      tile("bundle", "Set Booster Bundle 2"),
      tile("box", "Set Booster Box"),
    ],
    "self",
  );
  assert.deepEqual(picks.map((t) => t.slug), ["case", "box", "etb", "bundle"].slice(0, GOES_WITH_MAX));
  assert.deepEqual(goesWithPicks([tile("a", "Set Booster Box")], "x"), [], "one pick is not worth a row");
});

test("gw1: a kit test with a holdout, its own tagged placement, labelled Ad, the table untouched", () => {
  const t = XP_TESTS.find((x) => x.id === "gw1");
  assert.ok(t);
  assert.deepEqual([...t!.arms], ["off", "on"]);
  assert.ok(Date.parse(t!.end) - Date.parse(t!.start) <= 14 * 864e5);
  assert.ok((PLACEMENTS as readonly string[]).includes("goes-with"));
  const src = readFileSync(new URL("../src/components/GoesWith.tsx", import.meta.url), "utf8");
  assert.match(src, /rel=\{REL_SPONSORED\}/);
  assert.match(src, />Ad</);
  const page = readFileSync(new URL("../src/app/[region]/p/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<XpShow id="gw1" arm="on">/);
});
