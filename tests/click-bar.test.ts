import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CLICK_BAR_ID, CLICK_BAR_SCRIPT } from "../src/lib/click-bar";

/** A click on a link shows the bar until the address changes; a click that opens the quick view shows nothing (DECISIONS.md, 2026-12-25). */
function browser() {
  const on: Record<string, (e: unknown) => void> = {};
  const later: (() => void)[] = [];
  let tick: (() => void) | null = null;
  let bars = 0;
  const location = { href: "https://site.test/us", origin: "https://site.test" };
  const el = () => ({ style: {}, setAttribute() {}, getBoundingClientRect() {}, remove: () => bars-- });
  const document = { createElement: el, documentElement: { appendChild: () => bars++ } };
  new Function("window", "document", "location", "matchMedia", "addEventListener", "setTimeout", "clearTimeout", "setInterval", "clearInterval", CLICK_BAR_SCRIPT)(
    { matchMedia: true }, document, location, () => ({ matches: false }), (n: string, f: (e: unknown) => void) => (on[n] = f),
    (f: () => void) => later.push(f), () => (later.length = 0), (f: () => void) => ((tick = f), 1), () => (tick = null),
  );
  const click = (href: string, more: { taken?: boolean; target?: string; ctrlKey?: boolean; inButton?: boolean } = {}) => {
    let own: ((e: unknown) => void) | null = null;
    const a = { href, origin: new URL(href).origin, target: more.target ?? "", hasAttribute: () => false, contains: () => true, addEventListener: (_: string, f: (e: unknown) => void) => (own = f) };
    const target = { closest: (s: string) => (s === "a[href]" ? a : more.inButton ? {} : null) };
    const e = { target, button: 0, ctrlKey: more.ctrlKey ?? false, defaultPrevented: false };
    on.click(e);
    e.defaultPrevented = more.taken ?? false;
    (own as ((e: unknown) => void) | null)?.(e);
    later.splice(0).forEach((f) => f());
  };
  return { click, arrive: (href: string) => { location.href = href; tick?.(); }, bars: () => bars };
}

test("the bar runs from the click to the next page", () => {
  const b = browser();
  b.click("https://site.test/us/deals");
  assert.equal(b.bars(), 1);
  b.arrive("https://site.test/us/deals");
  assert.equal(b.bars(), 0);
});

test("a quick view, a button inside a tile, a new tab, another site and a jump on this page draw nothing", () => {
  const b = browser();
  b.click("https://site.test/us/p/box", { taken: true });
  b.click("https://site.test/us/p/box", { inButton: true });
  b.click("https://site.test/us/deals", { target: "_blank" });
  b.click("https://site.test/us/deals", { ctrlKey: true });
  b.click("https://shop.test/box");
  b.click("https://site.test/us#prices");
  assert.equal(b.bars(), 0);
});

test("the layout carries it, and it has no layout of its own", () => {
  assert.match(readFileSync("src/app/layout.tsx", "utf8"), /__html: CLICK_BAR_SCRIPT/);
  assert.match(CLICK_BAR_SCRIPT, /position:fixed/);
  assert.ok(CLICK_BAR_SCRIPT.includes(CLICK_BAR_ID) && CLICK_BAR_SCRIPT.length < 2500);
});
