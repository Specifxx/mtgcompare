import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { COUNT_PAGE_VIEWS, HUMAN_ACTS, KEEP_EVENTS, MAX_HELD, MAX_PER_TAB, guardCalls, openGate, underCap, type VaWindow } from "../src/lib/human-visit";

// Vercel bills every page view and event; robots that only load pages cost US$25 on 1 January 2027 (lib/human-visit.ts).

const buy = (n = 0) => ["event", { name: "buy_click", n }] as const;

test("only buy clicks are counted: no page views, no other event (owner, 2027-01-02)", () => {
  assert.deepEqual([...KEEP_EVENTS], ["buy_click", "buy_product"]);
  assert.equal(COUNT_PAGE_VIEWS, false);
  const sent: unknown[][] = [];
  const w: VaWindow = {};
  guardCalls(w);
  openGate(w);
  w.va = (...c) => void sent.push(c); // Vercel's script taking its place
  w.va("event", { name: "xp" });
  w.va("pageview", { path: "/" });
  w.va("event", undefined);
  w.va(...buy());
  w.va("event", { name: "buy_product" });
  assert.deepEqual(sent, [[...buy()], ["event", { name: "buy_product" }]]);
});

test("a buy click made before the first act is held, then sent once, after beforeSend", () => {
  const w: VaWindow = {};
  guardCalls(w);
  w.va?.(...buy(1));
  guardCalls(w); // a second mount changes nothing
  w.va?.(...buy(2));
  w.va?.("beforeSend", "f");
  assert.deepEqual(w.vaq, [["beforeSend", "f"]], "held until the act");
  openGate(w);
  openGate(w);
  assert.deepEqual(w.vaq, [["beforeSend", "f"], [...buy(1)], [...buy(2)]]);
});

test("a queue or a function that was there first is kept behind the gate", () => {
  const w: VaWindow = { vaq: [["event", { name: "xp" }], [...buy()]] };
  w.va = (...c) => void w.vaq!.push(c);
  guardCalls(w);
  assert.deepEqual(w.vaq, []);
  openGate(w);
  w.va!(...buy(3));
  assert.deepEqual(w.vaq, [[...buy()], [...buy(3)]]);
});

test("the held list and a tab's events are both capped", () => {
  const w: VaWindow = {};
  guardCalls(w);
  for (let i = 0; i < MAX_HELD + 20; i++) w.va?.(...buy(i));
  openGate(w);
  assert.equal(w.vaq?.length, MAX_HELD);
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

test("nothing is counted from the server: a track() there skips the browser's gate", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));
  assert.deepEqual(walk("src").filter((f) => readFileSync(f, "utf8").includes("@vercel/analytics/server")), []);
});
