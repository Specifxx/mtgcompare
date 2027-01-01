import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { leadsToTrial } from "../src/components/plans/TrialNote";

// A signed-out press on a trial goes sign-in first. Whichever way they sign in, they must come back to that trial, and the page says so.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the trial note shows only for a plan press that goes on to checkout", () => {
  assert.ok(leadsToTrial("/premium?plan=silver&billing=monthly&go=1"));
  assert.ok(leadsToTrial("/premium?plan=gold&billing=yearly&go=1"));
  for (const n of [null, "", "/watches", "/premium", "/premium?plan=passes", "/premium?plan=diamond&billing=monthly&go=1", "/premium?plan=silver"]) assert.ok(!leadsToTrial(n), String(n));
  assert.match(read("src/components/premium/SignIn.tsx"), /<TrialNote \/>/);
});

test("the emailed sign-in link carries the page they were going to, and the page it opens goes there", () => {
  assert.match(read("src/lib/premium-member.ts"), /method: "email", email, next: /);
  assert.match(read("src/components/premium/VerifyLink.tsx"), /\[#&\]n=/);
});
