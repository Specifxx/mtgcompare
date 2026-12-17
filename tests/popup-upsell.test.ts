// The Premium line in the pop-up ads (owner, 2026-12-17; lib/popup-upsell.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POPUP_UPSELL_TEXT, popupUpsellArm, popupUpsellFunnel } from "../src/lib/popup-upsell";

const pop = readFileSync(new URL("../src/components/EbayTakeover.tsx", import.meta.url), "utf8");
const member = readFileSync(new URL("../src/lib/premium-member.ts", import.meta.url), "utf8");

test("popup upsell: the owner's words", () => {
  assert.equal(POPUP_UPSELL_TEXT, "Get Premium to remove pop-up ads across all our sites");
});

test("popup upsell: one small line below the ads and the close control, a plain link to /premium, counted", () => {
  const line = pop.indexOf("data-popup-upsell");
  assert.ok(line > 0, "the line is drawn");
  assert.ok(pop.indexOf("No thanks, keep browsing") < line, "below the close control");
  const block = pop.slice(pop.lastIndexOf("<p", line), pop.indexOf("</p>", line));
  assert.match(block, /href="\/premium"/);
  assert.match(block, /notePopupUpsellClick\(/);
  assert.match(block, /trackPremium\("premium_cta", \{ surface: "popup-upsell" \}\)/);
  // Never a new tab, and it does not touch the close lock.
  assert.doesNotMatch(block, /target=|setLeft|close\(/);
  // A checkout it starts reads in the pop-up's funnel.
  assert.match(member, /popupUpsellFunnel\(event, params\)/);
});

test("popup upsell: the funnel sends nothing outside a browser or before a click", () => {
  assert.equal(popupUpsellArm(), "");
  assert.doesNotThrow(() => popupUpsellFunnel("premium_checkout_open", { plan: "monthly" }));
});
