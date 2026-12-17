import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// A MEMBER STILL SEES THE PLANS (owner, 2026-12-17: "we should still have the prices and page home despite saying you're
// premium so people have the option to change plans etc").
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PANEL = "src/components/premium/PremiumPanel.tsx";

test("a member sees their membership card AND the plan card", () => {
  const s = read(PANEL);
  assert.match(s, /return memberCard \? \(\s*<div className="grid gap-4" data-member-plans>\s*\{memberCard\}\s*\{planCard\}/);
  assert.match(s, /data-your-plan/);
});

test("a member who cannot check out never gets a checkout button: their plan, an in-place switch or billing", () => {
  const s = read(PANEL);
  assert.match(s, /const canBuy = !isMember \|\| source === "pass";/);
  assert.match(s, /\{canBuy \? \(\s*<button[^>]*onClick=\{\(\) => subscribe\(\)\}/);
  const action = s.slice(s.indexOf("function MemberPlanAction"));
  assert.doesNotMatch(action, /subscribe\(|startCheckout/);
  assert.match(action, /Your current plan/);
  // Nobody already paying is re-priced, so only someone who can buy sees the lock-in note.
  assert.match(s, /\{canBuy && <PriceRiseNote \/>\}/);
  assert.match(s, /<PassOffers bare readOnly=\{!canBuy\} \/>/);
});

test("the plan read and the yearly switch go to the shared service's plan route, never to checkout", () => {
  const lib = read("src/lib/premium-member.ts");
  assert.match(lib, /premiumApi\("plan", \{ token \}\)/);
  assert.match(lib, /premiumApi\("plan", \{ token, action: "switch-annual" \}\)/);
  assert.match(read("src/components/premium/PassOffers.tsx"), /readOnly \? \(/);
});
