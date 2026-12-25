import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { KEEP_PAGE_SCRIPT, KEPT_KEY, keptMain } from "../src/lib/keep-page";

/** One lost script file blanked a product page in Googlebot's live test (25 Dec 2026): the page must be put back. */
function browser() {
  const listeners: Record<string, (e: unknown) => void> = {};
  let onChange: () => void = () => {};
  const main = { innerHTML: "<h1>Box</h1>", querySelector: () => ({}) };
  const body = { innerHTML: "<main><h1>Box</h1></main>", querySelector: () => (body.innerHTML.includes("<main") ? main : null) };
  const window: Record<string, unknown> = {};
  const document = { body, documentElement: {}, readyState: "complete", addEventListener() {} };
  class MutationObserver {
    constructor(cb: () => void) {
      onChange = cb;
    }
    observe() {}
  }
  new Function("window", "document", "addEventListener", "MutationObserver", "setTimeout", KEEP_PAGE_SCRIPT)(
    window, document, (n: string, f: (e: unknown) => void) => (listeners[n] = f), MutationObserver, (f: () => void) => f(),
  );
  return { window, body, fail: (tagName: string, src: string) => listeners.error({ target: { tagName, src } }), wipe: () => { body.innerHTML = ""; onChange(); } };
}

test("a page wiped after a lost script file is put back as the server sent it", () => {
  const b = browser();
  b.fail("SCRIPT", "https://dexcompare.io/_next/static/chunks/2972.js");
  b.wipe();
  assert.equal(b.body.innerHTML, "<main><h1>Box</h1></main>");
  assert.equal(b.window[KEPT_KEY], "<h1>Box</h1>");
});

test("a photo or another site's script that fails keeps nothing", () => {
  const b = browser();
  b.fail("IMG", "https://cdn.shopify.com/a.jpg");
  b.fail("SCRIPT", "https://www.googletagmanager.com/gtag/js");
  assert.equal(b.window[KEPT_KEY], undefined);
});

test("it is the head's first script, the error page draws the kept page, and it asks nothing about the visitor", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.equal(layout.indexOf("__html: KEEP_PAGE_SCRIPT"), layout.indexOf("__html: "));
  assert.match(readFileSync("src/app/error.tsx", "utf8"), /keptMain\(\)/);
  assert.doesNotMatch(KEEP_PAGE_SCRIPT, /userAgent|bot/i);
  assert.equal(keptMain(), null);
});
