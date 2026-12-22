import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { viaOf } from "../src/lib/return-visit";
import { PUSH_SERVICE, pushKeyFor, urlBase64ToBytes } from "../src/lib/web-push";

// Browser notifications (DECISIONS.md "Web push", 2026-12-22).
const read = (f: string) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("permission is asked only on a click, and only the shared service is called", () => {
  assert.equal(PUSH_SERVICE, "https://riftcompare.com/api/sister-push");
  const c = read("src/components/WebPushButton.tsx");
  const effect = c.slice(c.indexOf("useEffect(()"), c.indexOf("async function enable"));
  assert.doesNotMatch(effect, /requestPermission|pushManager\.subscribe|register\(/);
  assert.match(c, /async function enable\(\)[\s\S]*requestPermission/);
  assert.match(c, /onClick=\{enable\}/);
  assert.match(c, /onClick=\{disable\}/);
});

test("the button has a key only when the service sends that topic for this site", () => {
  assert.equal(pushKeyFor({ key: "k", sites: { mtg: ["restock"] } }, "restock"), "k");
  assert.equal(pushKeyFor({ key: "k", sites: { mtg: ["restock"] } }, "preorders"), null);
  assert.equal(pushKeyFor({ key: "k", sites: { dex: ["preorders"] } }, "preorders"), null);
  for (const bad of [null, {}, { error: "off" }, { key: "", sites: { mtg: ["restock"] } }]) assert.equal(pushKeyFor(bad, "restock"), null);
  assert.deepEqual(Array.from(urlBase64ToBytes("AQID")), [1, 2, 3]);
});

test("the service worker only shows the notification and opens this site's own pages", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  assert.doesNotMatch(sw, /fetch\(|caches\.|DexCompare/);
});

test("the button is on the US restock, release and pre-order pages only", () => {
  const users = ["back-in-stock/page.tsx", "preorders/[set]/page.tsx", "releases/page.tsx"].map((f) => `src/app/[region]/${f}`);
  for (const f of users) assert.match(read(f), /\{(us|r\.market === "US") && <WebPushButton topic=/);
  const walk = (d: string): string[] =>
    fs.readdirSync(new URL(`../${d}`, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const importers = walk("src").filter((f) => /\.tsx$/.test(f) && f !== "src/components/WebPushButton.tsx" && /<WebPushButton/.test(read(f)));
  assert.deepEqual(importers.sort(), users.sort());
});

test("the feed is CDN-held and its visits are counted as push", () => {
  assert.match(read("src/app/push-feed.json/route.ts"), /export const dynamic = "force-dynamic"/);
  assert.match(read("next.config.js"), /CDN_PAGES = \[[^\]]*"\/push-feed\.json"/);
  assert.equal(viaOf("", "?utm_source=push&utm_medium=webpush&utm_campaign=push-restock", "mtgcompare.app"), "push");
  assert.match(read("src/lib/track.ts"), /"push_optin"/);
});
