// Premium members see all ads (owner, 2026-12-02): no ad is hidden, suppressed or replaced for a member, and ad-free is not a
// Premium benefit anywhere. This sweeps the sources the way RiftCompare's ad-free-tier test does: the flag, the hiding rule,
// the gates and the copy must all be gone. It reads sources only, so it runs without React or a database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("premium members see all ads: no ad-free flag, hiding rule or gate anywhere", () => {
  assert.doesNotMatch(src("src/app/globals.css"), /data-adfree/, "no CSS rule hides ads for members");
  for (const p of ["src/components/GutterAds.tsx", "src/components/AdDock.tsx"]) assert.doesNotMatch(src(p), /data-adfree/, `${p} shows its ads to members too`);
  assert.doesNotMatch(src("src/app/layout.tsx"), /AdFreeSync|ADFREE_BOOT_SCRIPT/, "no ad-free boot script or sync runs");
  assert.doesNotMatch(src("src/lib/premium-member.ts"), /ADFREE_BOOT_SCRIPT/, "the ad-free export is gone");
  assert.doesNotMatch(src("src/components/premium/AdFreeSync.tsx"), /setAttribute\("data-adfree"\)/, "the leftover sync file never stamps the flag");
  // the price rows never ask about membership: eBay and TCGplayer rows show for everyone
  for (const p of ["src/components/EbayStrip.tsx", "src/components/OfferTable.tsx", "src/components/BestPriceCard.tsx", "src/components/OfferRows.tsx"]) {
    assert.doesNotMatch(src(p), /premium|adFree|data-adfree/i, `${p} shows its rows to everyone`);
  }
});

test("ad-free is not sold as a Premium benefit: no ad-free copy on the premium page or in the premium panel", () => {
  assert.doesNotMatch(src("src/app/(site)/premium/page.tsx"), /ad-free|adfree|no ads|without ads/i, "the pricing page does not sell ad removal");
  assert.doesNotMatch(src("src/components/plans/MemberPlans.tsx") + src("src/lib/plan-config.ts") + src("src/lib/plans.ts"), /ad-free|adfree|no ads|without ads/i, "the panel does not sell ad removal");
});
