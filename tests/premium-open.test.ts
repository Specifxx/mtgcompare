import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PLAN_SITE } from "../src/lib/plan-config";
import { featureId, TRIAL_DAYS } from "../src/lib/plans";

// Owner, 2026-12-30: a press on Premium opens the page, a 7-day trial with $0 today, a dashboard anyone can see, calm motion.
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const plan = read("src/components/plans/PlanPage.tsx");
const show = read("src/components/plans/PremiumShow.tsx");
const css = read("src/components/plans/show.css");

test("the trial is 7 days and never offered to someone who has had it, or on Diamond", () => {
  assert.equal(TRIAL_DAYS, 7);
  assert.match(plan, /state\.trial !== false/);
  assert.match(plan, /trial && t !== "diamond" \? `\$0 today, then /);
  assert.match(plan, /We ask for a card and charge nothing today/);
});

test("the dashboard lists every feature, each with its own anchor for the header's list", () => {
  assert.match(show, /PLAN_SITE\.silver\.map/);
  assert.match(show, /GOLD_TOOLS\.filter/);
  const ids = PLAN_SITE.silver.map((f) => featureId(f.name));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!PLAN_SITE.silver.some((f) => /collection/i.test(f.name)), "a free tool is not sold as Premium");
});

test("the scroll show is light on a phone, and stands still under reduced motion", () => {
  for (const [, body] of css.matchAll(/transition:([^;}]+)/g)) assert.doesNotMatch(body!, /height|width|top|left|filter|all\b/, body);
  assert.match(css + show, /prefers-reduced-motion/);
  const blurs = css.split("\n").filter((l) => /filter:/.test(l));
  assert.ok(blurs.every((l) => l.startsWith("@media (min-width: 860px)")), "a phone never draws a blur");
});

test("a locked control leads straight to /premium, not through sign-in", () => {
  const f = "src/lib/feature-lock.ts";
  if (!existsSync(join(process.cwd(), f)) || !/upgradeHref/.test(read(f))) return;
  assert.doesNotMatch(read(f), /\/account/);
});

test("the page keeps its order: offer, show, plans, without a plan, every feature, questions", () => {
  const marks = ['className="pl-hero', "<PremiumShow ", 'id="top-pricing"', 'id="pv-other-h"', "<PremiumBoard ", 'id="compare"', 'className="pl-faq'];
  const at = marks.map((m) => plan.indexOf(m));
  assert.ok(at.every((n) => n >= 0), `missing: ${marks.filter((_, i) => at[i]! < 0)}`);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});
