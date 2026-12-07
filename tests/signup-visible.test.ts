import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { weeklyBoxLive, WEEKLY_BOX_FROM } from "../src/lib/weekly-box";

// DECISIONS.md, "a sign-up people can see" (2026-11-12).

const read = (p: string) => fs.readFileSync(p, "utf8");

test("the price alert is a button under the best price, once per product page, and opens only on a tap", () => {
  const page = read("src/app/[region]/p/[slug]/page.tsx");
  assert.equal(page.match(/<PriceAlert\b/g)?.length, 1, "one form per page (its field ids are the product's)");
  assert.ok(page.indexOf("<PriceAlert") < page.indexOf("<OfferTable"), "above the price table");
  assert.ok(page.indexOf("<PriceAlert") > page.indexOf('id="best"'));
  assert.match(page.slice(page.indexOf("<PriceAlert\n")), /^<PriceAlert[^>]*\bprominent\b/s);
  const form = read("src/components/PriceAlertForm.tsx");
  assert.match(form, /useState\(false\)/, "closed until the visitor opens it");
  assert.ok(!/useEffect|setTimeout|IntersectionObserver/.test(form), "nothing opens it by itself");
  // One tap for anyone signed in (2026-11-19): a button that saves only on a tap, through the account's token, never by itself.
  const one = read("src/components/premium/PriceAlert.tsx");
  assert.ok(!/useEffect|setTimeout|IntersectionObserver/.test(one), "the one-tap alert never saves by itself");
  // signed out: the ordinary form (with the a1 label test's words when the page carries it, 8-22 Dec)
  assert.match(one, /if \(!signedIn \|\| now == null\)\s*return [^;]*<PriceAlertForm \{\.\.\.formProps\} \/>;/, "signed out: the ordinary form");
  assert.match(one, /onClick=\{\(\) => save\(tapPrice\(\)\)\}/, "saves only on a tap");
});

test("the weekly-drops box asks for an address only, on the hub pages, on a product page only as the t1 test's arm, and is no pop-up", () => {
  const box = read("src/components/WeeklyDropsBox.tsx");
  assert.match(box, /JSON\.stringify\(\{ site, region, email: [^}]*kind: "weekly" \}\)/);
  assert.ok(!/localStorage|document\.cookie|position: "fixed"|<dialog|<h[1-6]/.test(box), "no storage, no overlay, no heading");
  assert.ok(!/useEffect|setTimeout/.test(box));
  assert.match(box, /name="website"/, "the honeypot stays");
  for (const p of ["page.tsx", "deals/page.tsx", "sets/[set]/page.tsx", "price-moves/page.tsx", "this-week/page.tsx"]) {
    const src = read(`src/app/[region]/${p}`);
    assert.equal(src.match(/<WeeklyDropsBox/g)?.length, 1, p);
    assert.match(src, /\{weeklyBoxLive\(\) && <WeeklyDropsBox site=\{ALERT_SITE_KEY\} region=\{r\.market\}/, `${p}: drawn by the server, behind the date`);
  }
  // The product page carries it only as the test kit's t1 retention test (lib/xp.ts, 5-19 Dec 2026, DECISIONS.md "The test kit"):
  // once, under the price table, inside its "on" arm (hidden for the control), never above the table.
  const page = read("src/app/[region]/p/[slug]/page.tsx");
  assert.equal(page.match(/<WeeklyDropsBox\b/g)?.length, 1);
  assert.match(page, /<XpShow id="t1" arm="on">\s*<WeeklyDropsBox /);
  assert.ok(page.indexOf("<WeeklyDropsBox") > page.indexOf("<OfferTable"));
});

test("the box waits for the alert service's release", () => {
  assert.equal(weeklyBoxLive(new Date("2026-11-13T23:59:00Z")), false);
  assert.equal(weeklyBoxLive(new Date(WEEKLY_BOX_FROM)), true);
  assert.ok(!read("src/lib/weekly-box.ts").includes("use client"), "decided on the server: nothing is added in the browser");
});
