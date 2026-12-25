import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// A MEMBER STILL SEES THE PLANS (owner, 2026-12-17: "we should still have the prices and page home despite saying you're
// premium so people have the option to change plans etc"), and never a second checkout.
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PAGE = "src/components/plans/PlanPage.tsx";
const MEMBER = "src/components/plans/MemberPlans.tsx";

test("a member gets their dashboard, with the plans inside it; everyone else gets the plans", () => {
  const s = read(MEMBER);
  assert.match(s, /data-member-plans/);
  assert.match(s, /\{member \? <MemberHome .*plans=\{plans\} \/> : <>\{extra\?\.\(false\)\}\{plans\(\)\}<\/>\}/);
  assert.match(s, /<PlanPage\n\s*embedded=\{!!m\}/);
  assert.match(read("src/components/plans/MemberHome.tsx"), /\{open && plans\(m\)\}/, "the plans open inside the dashboard");
});

test("a member who cannot check out never gets a checkout button: their plan, an in-place change or billing", () => {
  const s = read(PAGE);
  assert.match(s, /if \(mine && !\(member\?\.canCheckout\)\)/);
  assert.match(s, /if \(level && member && !member\.canCheckout\)\s*return <button[^>]*onClick=\{\(\) => run\(t, openBilling\)\}/);
  assert.match(s, /const passesOn = passes && canBuy && checkoutLive && \(!level \|\| !!member\?\.canCheckout\)/);
  assert.match(read("src/components/plans/plan-adapter.ts"), /canCheckout: source === "pass"/, "only a pass holder may check out");
  // Nobody already paying is re-priced, so only someone who can buy sees the lock-in note.
  assert.match(read(MEMBER), /note=\{!risen && \(!member \|\| pass\) \?/);
});

test("the plan read, the yearly switch and the Gold upgrade go to the shared service's plan route, never to checkout", () => {
  const lib = read("src/lib/premium-member.ts");
  assert.match(lib, /premiumApi\("plan", \{ token \}\)/);
  assert.match(lib, /premiumApi\("plan", \{ token, action: "switch-annual" \}\)/);
  assert.match(lib, /premiumApi\("plan", \{ token, action: "upgrade-gold" \}\)/);
  assert.match(lib, /action: "downgrade-silver" \| "resume"/);
});
