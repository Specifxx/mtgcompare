import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_SET, guideBoxPicks } from "../src/components/GuideSetBox";
import { GUIDE_MODULES } from "../src/content/guides/modules";
import { SETS } from "../src/lib/sets";
import { XP_TESTS } from "../src/lib/xp";
import { PLACEMENTS } from "../src/lib/affiliate";

const tile = (slug: string, name: string, extra: Record<string, unknown> = {}) => ({ slug, name, imageUrl: "https://x/i.jpg", priceCents: 5000, url: "https://www.tcgplayer.com/product/1", ...extra });

// gb1 (owner, 2026-12-21): "Open the set" on a set guide, the set's case then box on TCGplayer.
test("gb1: every mapped guide exists and every set is known", () => {
  for (const [guide, set] of Object.entries(GUIDE_SET)) {
    assert.ok((GUIDE_MODULES as Record<string, unknown>)[guide], guide);
    assert.ok(SETS.some((s) => s.slug === set), set);
  }
});

test("gb1: the case first, then the box; never a pack, bundle or single; at most two", () => {
  const picks = guideBoxPicks(
    [tile("pack", "Set Play Booster Pack"), tile("bundle", "Set Bundle"), tile("card", "Chase Card", { kind: "single" }), tile("box", "Set Play Booster Box"), tile("case", "Set Play Booster Box Case")],
    "set",
  );
  assert.deepEqual(picks.map((t) => t.slug), ["case", "box"]);
  assert.deepEqual(guideBoxPicks([tile("pack", "Set Play Booster Pack")], "set"), []);
});

test("gb1: a kit test with a holdout, max 14 days, its own tagged placement, labelled Ad", () => {
  const t = XP_TESTS.find((x) => x.id === "gb1");
  assert.ok(t);
  assert.deepEqual([...t!.arms], ["off", "on"]);
  assert.ok(Date.parse(t!.end) - Date.parse(t!.start) <= 14 * 864e5);
  assert.ok((PLACEMENTS as readonly string[]).includes("guide-box"));
  const src = readFileSync(new URL("../src/components/GuideSetBox.tsx", import.meta.url), "utf8");
  assert.match(src, /rel=\{REL_SPONSORED\}/);
  assert.match(src, />Ad</);
  const page = readFileSync(new URL("../src/app/[region]/guides/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<XpShow id="gb1" arm="on">/);
  assert.match(page, /<XpSeen id="gb1" \/>/);
});
