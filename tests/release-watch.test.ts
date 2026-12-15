import { test } from "node:test";
import assert from "node:assert/strict";
import { isRelease, movement, phase, listKey } from "../src/lib/release-watch";

test("pre-release, seven release days, then history", () => {
  const date = "2027-01-29", start = Date.parse(date);
  assert.equal(phase(date, start - 1), "Pre-release");
  assert.equal(phase(date, start), "Release week");
  assert.equal(phase(date, start + 7 * 86400000 - 1), "Release week");
  assert.equal(phase(date, start + 7 * 86400000), "Released");
});

test("movement distinguishes unavailable, new listings and cents", () => {
  assert.equal(movement(undefined, 300), "New listing");
  assert.equal(movement(300, null), "Sold out");
  assert.equal(movement(null, 300), "Now available");
  assert.equal(movement(300, 299), -1);
  assert.equal(movement(300, 301), 1);
  assert.equal(movement(300, 300), null);
  assert.equal(movement(null, null), null);
});

test("only known regional set paths can be resumed", () => {
  const valid = { path: "/au/sets/example-1", date: "2027-01-01", name: "Example" };
  assert.ok(isRelease(valid));
  for (const path of ["//example.com", "/us/sets/../../account", "/uk/sets/a#evil", "javascript:alert(1)", "/au/sets/"]) {
    assert.ok(!isRelease({ ...valid, path }));
  }
});

test("browser storage keys stay separate across sign-ins and omit credentials", async () => {
  const key = await listKey("example-token");
  assert.equal(key, await listKey("example-token"));
  assert.notEqual(key, await listKey("another-token"));
  assert.ok(!key.includes("example-token"));
});
