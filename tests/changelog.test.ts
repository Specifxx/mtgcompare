import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHANGES, changeDate, fromVisitors } from "../src/lib/changelog";

test("changelog: newest first, real dates, plain dates for every visitor", () => {
  const days = CHANGES.map((c) => c.date);
  for (const d of days) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual([...days].sort().reverse(), days);
  assert.equal(changeDate("2026-12-21"), "21 Dec 2026");
  assert.ok(fromVisitors(CHANGES).length >= 1);
});

test("/changelog is a new noindex page and /feedback reads the same list", () => {
  const page = readFileSync("src/app/(site)/changelog/page.tsx", "utf8");
  assert.match(page, /robots: \{ index: false, follow: true \}/);
  assert.match(readFileSync("src/app/(site)/feedback/page.tsx", "utf8"), /fromVisitors\(CHANGES\)/);
});
