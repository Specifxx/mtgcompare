import test from "node:test";
import assert from "node:assert/strict";
import { REGIONS } from "../src/lib/regions";
import { descriptionIn, titleIn } from "../src/lib/regional-copy";

test("the US copy is unchanged; every other region names its country once", () => {
  assert.equal(titleIn("Sealed tools", REGIONS.us), "Sealed tools");
  assert.equal(titleIn("Sealed tools", REGIONS.uk), "Sealed tools (UK)");
  assert.equal(titleIn("Prices in Australia", REGIONS.au), "Prices in Australia");
  assert.equal(titleIn("x".repeat(62), REGIONS.uk), "x".repeat(62));
  assert.equal(descriptionIn("Free tools.", REGIONS.us), "Free tools.");
  assert.equal(descriptionIn("Free tools.", REGIONS.ca), "Free tools. For buyers in Canada.");
  assert.equal(descriptionIn("Free tools at Canadian stores.", REGIONS.ca), "Free tools at Canadian stores.");
});
