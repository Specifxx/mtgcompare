import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { DEFAULT_THEME, THEME_BOOT_SCRIPT, TH1_IN, bootTheme, themeFrom } from "../src/lib/theme";
import { XP_TESTS } from "../src/lib/xp";

function boot(storage: Record<string, string> | "blocked"): string | null {
  let attr: string | null = null;
  const localStorage =
    storage === "blocked"
      ? { getItem: () => { throw new Error("blocked"); } }
      : { getItem: (k: string) => storage[k] ?? null, setItem: (k: string, v: string) => (storage[k] = v) };
  const ctx = vm.createContext({ localStorage, document: { documentElement: { getAttribute: () => null, setAttribute: (_: string, v: string) => (attr = v) } } });
  vm.runInContext(THEME_BOOT_SCRIPT, ctx);
  return attr;
}

test("a new visitor gets the dark theme; a saved choice wins", () => {
  assert.equal(DEFAULT_THEME, "dark");
  assert.equal(boot({}), "dark");
  assert.equal(boot({ "mc-theme": "light" }), "light");
  assert.equal(boot({ "mc-theme": "dark" }), "dark");
  assert.equal(boot({ "mc-theme": "junk" }), "dark");
  assert.equal(boot("blocked"), "dark");
  for (const v of [null, "light", "dark", "junk"]) assert.equal(boot(v == null ? {} : { "mc-theme": v }), themeFrom(v));
});

test("dark is keyed on the attribute, never the OS media query, so the boot script decides", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.doesNotMatch(css, /prefers-color-scheme/);
  assert.match(css, /:root:not\(\[data-theme="light"\]\) \{/);
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /THEME_BOOT_SCRIPT/);
});

// th1 (lib/xp.ts): the default-theme A/B. A saved choice always wins; only a browser with no saved theme joins and gets its arm.
function bootTh1(saved: string | null, arm: string | null, joined: boolean) {
  const store: Record<string, string> = {};
  if (saved !== null) store["mc-theme"] = saved;
  if (joined) store[TH1_IN] = "1";
  const attrs: Record<string, string> = {};
  if (arm) attrs["data-xp-th1"] = arm;
  const ctx = vm.createContext({
    localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) },
    document: { documentElement: { getAttribute: (k: string) => attrs[k] ?? null, setAttribute: (k: string, v: string) => (attrs[k] = v) } },
  });
  vm.runInContext(THEME_BOOT_SCRIPT, ctx);
  return { theme: attrs["data-theme"], joined: store[TH1_IN] === "1" };
}

test("th1: dark is the control; the boot script matches bootTheme and a saved choice always wins", () => {
  assert.deepEqual(XP_TESTS.find((t) => t.id === "th1")?.arms, ["dark", "light"]);
  for (const saved of [null, "light", "dark", "junk"]) {
    for (const arm of [null, "dark", "light"]) {
      for (const joined of [false, true]) {
        const r = bootTh1(saved, arm, joined);
        const valid = saved === "light" || saved === "dark";
        const inTest = joined || (arm !== null && !valid);
        assert.equal(r.theme, bootTheme(saved, arm, inTest), `${saved} ${arm} ${joined}`);
        if (valid) assert.equal(r.theme, saved);
        if (!joined) assert.equal(r.joined, arm !== null && !valid);
      }
    }
  }
  assert.equal(bootTh1(null, null, true).theme, "dark");
});
