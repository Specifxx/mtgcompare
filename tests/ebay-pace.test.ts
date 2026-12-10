import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const WORKFLOW = ".github/workflows/ebay-import.yml";
import { budgetDayElapsedHours, paceTarget, pacedRunCap, PACE_MAX_RUN } from "../src/lib/ebay-pace";

// 2026-12-10 is PST (UTC-8): midnight Pacific = 08:00 UTC.
const at = (iso: string) => Date.parse(iso);

test("elapsed hours follow the Pacific day", () => {
  assert.equal(budgetDayElapsedHours(at("2026-12-10T08:00:00Z")), 0);
  assert.equal(budgetDayElapsedHours(at("2026-12-10T20:30:00Z")), 12.5);
  assert.equal(budgetDayElapsedHours(at("2026-07-10T07:00:00Z")), 0); // PDT: midnight = 07:00 UTC
});

test("a run early in the day gets the lookahead share", () => {
  // 01:00 Pacific + 6 h lookahead = 7/24 of 4,800 = 1,400
  assert.equal(paceTarget({ daily: 4800, nowMs: at("2026-12-10T09:00:00Z") }), 1400);
  assert.equal(pacedRunCap({ daily: 4800, usedToday: 0, nowMs: at("2026-12-10T09:00:00Z") }), 1400);
});

test("a late run catches up what the missed runs did not spend (9 Dec: Dex 1,417 of 4,800)", () => {
  // 20:00 Pacific: target is the whole day; one run at most PACE_MAX_RUN
  assert.equal(pacedRunCap({ daily: 4800, usedToday: 1417, nowMs: at("2026-12-11T04:00:00Z") }), PACE_MAX_RUN);
  // 23:00 Pacific with 3,000 used: the rest of the day
  assert.equal(pacedRunCap({ daily: 4800, usedToday: 3000, nowMs: at("2026-12-11T07:00:00Z") }), 1800);
});

test("a run never passes the target line or the daily cap", () => {
  assert.equal(pacedRunCap({ daily: 4800, usedToday: 1500, nowMs: at("2026-12-10T09:00:00Z") }), 0);
  assert.equal(pacedRunCap({ daily: 4200, usedToday: 4200, nowMs: at("2026-12-11T07:30:00Z") }), 0);
  assert.equal(pacedRunCap({ daily: 4200, usedToday: 5000, nowMs: at("2026-12-11T07:30:00Z") }), 0);
  assert.equal(pacedRunCap({ daily: 0, usedToday: 0, nowMs: at("2026-12-10T20:00:00Z") }), 0);
});

test("the eBay workflow paces every run and keeps the fixed share only as a fallback", () => {
  const wf = readFileSync(WORKFLOW, "utf8");
  assert.match(wf, /PACED="\$\(npx tsx scripts\/ebay-pace\.ts \|\| true\)"/);
  assert.match(wf, /export EBAY_RUN_CAP="\$PACED"/);
  for (const c of ["37 8", "37 19", "37 13", "37 2", "7 5", "7 23"]) assert.ok(wf.includes(`- cron: "${c} * * *"`), c);
  // a pulse handed a big catch-up sweeps instead
  assert.match(wf, /\[ "\$PULSE" = "true" \] && \[ "\$EBAY_RUN_CAP" -gt \$\(\( DAILY \/ 4 \)\) \]/);
});
