import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// The day-of-Premium row (owner, 2026-12-30: "a progress bar towards like 1 day of premium, and they can claim it").
const read = (p: string) => readFileSync(p, "utf8");
const bar = read("src/components/plans/DayBar.tsx");
const css = read("src/components/plans/day-bar.css");
const adapter = read("src/components/plans/day-bar-adapter.ts");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx$/.test(e.name) ? [join(dir, e.name)] : []));

test("nothing is checked in or claimed until it is pressed", () => {
  const load = bar.slice(bar.indexOf("export function DayBar"), bar.indexOf("const act = async"));
  assert.match(load, /askLoyalty\(\{\}\)/);
  assert.doesNotMatch(load, /"checkin" *\}|action:/);
});

test("it is a row in the page: never fixed, floating or a dialog, and as tall in every state", () => {
  assert.doesNotMatch(css, /position: *(fixed|sticky)/);
  assert.doesNotMatch(bar, /<dialog|setInterval|setTimeout/);
  assert.match(css, /\.pl-daily \{[^}]*min-height/);
});

test("it is on the home page, the account page and, where the site has one, the plans page", () => {
  const all = files("src").map((f) => read(f)).join("\n");
  assert.match(all, /<DayBar place="home"/);
  assert.match(all, /<DayBar place="account"|<DayRow s=\{me\}/);
  assert.match(all, /<CheckInDot pin \/>/);
  if (existsSync("src/components/plans/PlanPage.tsx")) {
    assert.match(read("src/components/plans/PlanPage.tsx"), /\{!member && <DayBar place="premium"/);
    assert.match(read("src/components/plans/MemberHome.tsx"), /m\.source === "pass" && <DayBar place="member"/);
  }
});

test("the account is asked from the browser with its token in the body, and no other site is named to the visitor", () => {
  assert.match(adapter, /\$\{PREMIUM_SERVICE\}\/api\/loyalty/);
  assert.match(adapter, /JSON\.stringify\(\{ token,/);
  assert.doesNotMatch(bar.replace(/^\s*\/\/.*$/gm, ""), /rift/i);
});
