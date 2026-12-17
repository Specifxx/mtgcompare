import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { XP_BOOT_SCRIPT, XP_TESTS } from "../src/lib/xp";

// wt1, the winter look (owner, 2026-12-17: "light blue and snowflakes ... we need to be constantly changing until we optimize").
// The same file on DexCompare, MTG Compare and TCG Prices.
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = read("src/app/globals.css");
const block = css.slice(css.indexOf("/* winter-wt1:start"), css.indexOf("/* winter-wt1:end */"));

test("wt1 is a two-arm test that ends with the year", () => {
  const t = XP_TESTS.find((x) => x.id === "wt1");
  assert.ok(t);
  assert.deepEqual([...t.arms], ["off", "on"]);
  assert.ok(Date.parse(t.end) <= Date.parse("2027-01-01T00:00:00Z"), "the winter look never outlives the season");
});

test("the boot script stamps the visitor's wt1 arm on <html>, and only inside the test's dates", () => {
  const t = XP_TESTS.find((x) => x.id === "wt1")!;
  const run = (now: number) => {
    const ls = new Map<string, string>();
    const attrs = new Map<string, string>();
    runInNewContext(XP_BOOT_SCRIPT, {
      Date: { now: () => now },
      Math,
      localStorage: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) },
      document: {
        createElement: () => ({ setAttribute() {}, textContent: "" }),
        head: { appendChild() {} },
        documentElement: { getAttribute: (k: string) => attrs.get(k) ?? null, setAttribute: (k: string, v: string) => void attrs.set(k, v) },
      },
    });
    return { coin: ls.get("xp-wt1"), attr: attrs.get("data-xp-wt1") };
  };
  const inside = run(Date.parse(t.start) + 3600e3);
  assert.ok(t.arms.includes(inside.coin as string));
  assert.equal(inside.attr, inside.coin);
  assert.equal(run(Date.parse(t.end) + 1).attr, undefined, "after the end: no attribute, today's look");
});

test("the winter look only recolours: keyed on the test, no layout, prices and buttons untouched, still under reduced motion", () => {
  assert.ok(block.length > 200, "the block is there");
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, "");
  // every selector outside the snow layer itself is under the test's attribute
  for (const sel of rules.match(/(^|})\s*([^{}@]+)\{/g) ?? []) {
    const s = sel.replace(/^}/, "").replace(/\{$/, "").trim();
    if (!s || /^(to|from|\d+%)$/.test(s)) continue;
    assert.ok(s.includes('[data-xp-wt1="on"]') || s.startsWith(".wt-snow"), `${s} is keyed on wt1`);
  }
  assert.doesNotMatch(rules, /--(brand|brand-ink|brand-soft|brand-strong|open|open-soft|ink|ad|ad-line)\s*:/, "prices, buttons and paid rows keep their colours");
  assert.doesNotMatch(rules, /^\s*(font|padding|margin|width|grid|flex|gap)[\w-]*\s*:/m, "nothing is resized or moved");
  assert.match(rules, /\.wt-snow \{\s*display: none;/, "no snow without the test");
  assert.match(rules, /pointer-events: none/, "the snow never takes a tap");
  assert.match(rules, /prefers-reduced-motion: reduce\)\s*\{\s*\.wt-snow i \{\s*animation: none;/);
});

test("every page carries the snow layer and counts the exposure, a second page counting `deep`", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /<div className="wt-snow" aria-hidden="true">/);
  assert.match(layout, /<XpSeen id="wt1" deep \/>/);
  const penny = read("src/components/MascotGuide.tsx");
  assert.match(penny, /\.pg-winter\{display:none\}/, "Penny's hat and scarf are hidden without the test");
  assert.match(penny, /<g className="pg-winter">/);
});
