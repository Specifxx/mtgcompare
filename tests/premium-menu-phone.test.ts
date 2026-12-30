import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The Premium button on a phone (owner, 2026-12-26: "Premium is still super glitchy on mobile phones").
const read = (p: string) => readFileSync(new URL(`../src/components/plans/${p}`, import.meta.url), "utf8");
const code = read("PremiumMenu.tsx");
const css = read("plans.css");
const header = code.slice(code.indexOf("export function PremiumMenu("), code.indexOf("export function PremiumMenuList("));

test("one element for a visitor and a member, so nothing is swapped or resized under a finger", () => {
  assert.equal(header.match(/pl-menu-btn\$/g)?.length, 1, "one button in the source, whoever is looking");
  assert.doesNotMatch(header, /<button/, "a link: a tap before the scripts arrive still leads somewhere");
  assert.match(css, /\.pl-menu-mark \{[^}]*width: 18px; height: 20px/, "the arrow and the medal share one box");
  assert.match(code, /return ready \? level : last/, "the account's answer always wins");
});

test("the list hangs from the page, and a press follows the link (owner, 2026-12-30: if I click on it, it should take me to the page)", () => {
  assert.match(header, /createPortal\(/);
  assert.doesNotMatch(header, /role: "button"/);
  assert.equal(header.match(/preventDefault/g)?.length, 1, "only the arrow and space keys, which open the list");
  assert.match(header, /Math\.abs\(window\.scrollY - from\) > 80/);
  assert.doesNotMatch(code, /nativeEvent/, "a click's pointerType is not there in every phone browser");
});

test("on a phone the list spans the screen under the bar, scrolls by itself and keeps the plans button in reach", () => {
  assert.match(css, /\.pl-menu-grid \{[^}]*overscroll-behavior: contain/);
  assert.match(css, /\.pl-menu-panel \{ left: 0; right: 0; width: auto/);
  assert.match(css, /\.pl-menu-all \{ position: sticky/);
});

test("in the phone menu the word Premium is a link to the page, and only the arrow opens the list (owner, 2026-12-30)", () => {
  const row = code.slice(code.indexOf("export function PremiumMenuList("));
  assert.match(row, /<a className="pl-mrow-go" href=\{PLAN_SITE\.plansHref\}/);
  assert.ok(row.indexOf("pl-mrow-go") < row.indexOf("<details"), "beside the list, never inside its summary");
  assert.match(css, /\.pl-mrow-go \{[^}]*inset: 0 56px auto 0/);
});
