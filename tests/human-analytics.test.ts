import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { HUMAN_ACTS, MAX_HELD, MAX_PER_TAB, holdCalls, takeHeld, underCap, type VaWindow } from "../src/lib/human-visit";

// Vercel bills every page view and event; robots that only load pages cost US$25 on 1 January 2027 (lib/human-visit.ts).

test("calls made before the first act are kept in order, then handed over once", () => {
  const w: VaWindow = {};
  holdCalls(w);
  w.va?.("event", { name: "a" });
  holdCalls(w);
  w.va?.("event", { name: "b" });
  assert.deepEqual(takeHeld(w), [["event", { name: "a" }], ["event", { name: "b" }]]);
  assert.equal(w.va, undefined, "Vercel's own queue can take the place");
  assert.deepEqual(takeHeld(w), []);
});

test("Vercel's own window.va is never replaced or removed", () => {
  const va = () => {};
  const w: VaWindow = { va };
  holdCalls(w);
  assert.deepEqual(takeHeld(w), []);
  assert.equal(w.va, va);
});

test("the held list and a tab's events are both capped", () => {
  const w: VaWindow = {};
  holdCalls(w);
  for (let i = 0; i < MAX_HELD + 20; i++) w.va?.("event");
  assert.equal(takeHeld(w).length, MAX_HELD);
  const m = new Map<string, string>();
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  let sent = 0;
  for (let i = 0; i < MAX_PER_TAB + 50; i++) if (underCap(store)) sent++;
  assert.equal(sent, MAX_PER_TAB);
  assert.equal(underCap(null), true, "blocked storage never silences a person");
});

test("scrolling by script is not an act", () => {
  assert.ok(!(HUMAN_ACTS as readonly string[]).includes("scroll"));
});

test("every mount of Vercel's <Analytics> goes through HumanAnalytics", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(dir, f.name)) : /\.tsx$/.test(f.name) ? [join(dir, f.name)] : []));
  const bad = walk("src").filter((f) => !f.endsWith("HumanAnalytics.tsx") && /<Analytics\b/.test(readFileSync(f, "utf8").replace(/^\s*(\/\/|\*).*$/gm, "")));
  assert.deepEqual(bad, []);
});
