// Premium-only advanced filters (owner, 2026-12-03): visible and padlocked for free visitors, enforced in the effect, measurable.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCKED_FEATURES, upgradeHref } from "../src/lib/feature-lock";

const src = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");

test("every locked feature name fits the sign-in source pattern, so a sign-up is attributed to its lock", () => {
  for (const f of Object.keys(LOCKED_FEATURES)) assert.match(f, /^[a-z][a-z_]{1,19}$/);
});

test("the upgrade link goes to /premium, through sign-in first for a visitor with no account", () => {
  assert.equal(upgradeHref("under_market", true), "/premium?from=under_market");
  assert.match(upgradeHref("saved_views", false), /^\/account\?src=saved_views&next=%2Fpremium%3Ffrom%3Dsaved_views$/);
});

test("the lists show the locks, count the press, and ignore the Premium controls unless the membership says Premium", () => {
  assert.match(src("components/premium/PremiumChips.tsx"), /locked && <LockGlyph \/>/, "free visitors see a padlock");
  const bar = src("components/GridControls.tsx");
  const browse = src("components/BrowseGrid.tsx");
  for (const list of [bar, browse]) {
    assert.match(list, /<PremiumChips\s+locked=\{locked/);
    assert.match(list, /pressLocked\(f, pm\.status === "free"\)/, "a press is counted");
    assert.match(list, /const floor = (adv|member) \? minUnder : 0/, "the under-median floor is enforced");
    assert.doesNotMatch(list, /lock\("(price|set|era|series|lang|band)/, "the basic sorts and filters stay free");
  }
  assert.match(bar, /sort === "under" && !adv \? own : sort/, "the under-median sort is enforced, not just hidden");
});

test("the Premium page lists the new features and carries the feature into its funnel events", () => {
  const panel = src("components/premium/PremiumPanel.tsx");
  assert.match(panel, /Advanced filters/);
  assert.match(panel, /Saved views/);
  for (const ev of ["premium_view", "premium_trial_click", "premium_checkout_open"]) assert.match(panel, new RegExp(`${ev}[^\\n]*feature: lockedFrom\\(\\)`));
  const page = src("app/(site)/premium/page.tsx");
  assert.match(page, /Advanced filters/);
  assert.match(page, /Saved views/);
});
