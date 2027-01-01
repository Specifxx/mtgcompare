import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ownFirst } from "../src/components/giveaway/GiveawayWatchPicks";
import { isRegular } from "../src/components/plans/DayBar";
import { ACCOUNT_KEY, memberClick } from "../src/lib/has-account";
import { PREMIUM_STORE_KEY } from "../src/lib/premium-member";
import type { Seen } from "../src/lib/since-visit";

// The members plan (owner, 2027-01-01: "Go with all of this"): one tap after sign-up, what changed on the home page, a yes-or-no member mark
// on buy clicks, and a question for the regulars. DECISIONS.md.
const read = (f: string) => readFileSync(`src/${f}`, "utf8");

test("a buy click says signed in or not, never who, in its own two-property event", () => {
  assert.equal(ACCOUNT_KEY, PREMIUM_STORE_KEY);
  assert.deepEqual(memberClick("product-table", true), ["buy_member", { k: "member", placement: "product-table" }]);
  assert.deepEqual(memberClick("product-table"), ["buy_member", { k: "visitor", placement: "product-table" }], "no browser storage: a visitor");
  const src = read("lib/has-account.ts").replace(/^\s*(\/\/|\/\*\*).*$/gm, "");
  assert.doesNotMatch(src, /who|email|fetch/, "only the token's presence is read");
});

test("watch picks start with what they opened themselves, in their region and in stock, then the popular ones", () => {
  const seen = (slug: string, o: Partial<Seen> = {}): Seen => ({ id: slug, r: "us", slug, n: slug, img: null, c: 1000, t: 1, ...o });
  const pop = ["a", "b", "c"].map((slug) => ({ id: slug, slug, name: slug, img: null, cents: 500 }));
  assert.deepEqual(ownFirst([seen("x"), seen("uk", { r: "uk" }), seen("gone", { c: null }), seen("b"), seen("y")], "us", pop).map((p) => p.slug), ["x", "b", "a"]);
  assert.deepEqual(ownFirst([], "us", pop).map((p) => p.slug), ["a", "b", "c"]);
});

test("an account with nothing saved opens on the one-tap block; it is decided once, so it never moves", () => {
  const hub = read("components/account/ProfileHub.tsx");
  assert.ok(hub.indexOf("{start ? ") < hub.indexOf("<ProfileCard info"), "above the profile card");
  assert.match(hub, /startRef\.current === null && watches\.s === "ok"/);
});

test("the home pages say what got better, to members only, without moving what is on screen", () => {
  const src = read("components/account/SinceHome.tsx");
  assert.match(src, /if \(!signedIn\) return;/);
  assert.match(src, /boundingClientRect\.top >= window\.innerHeight/);
  assert.doesNotMatch(src, /position: *fixed|<dialog|setInterval/);
  for (const p of ["app/(site)/page.tsx", "app/[region]/page.tsx"]) {
    const home = read(p);
    assert.ok(home.indexOf("<SinceHome") > home.indexOf("<Hero") && home.indexOf("<SinceHome") < home.indexOf("<HomeMoving "), p);
  }
  const peek = read("lib/since-visit.ts").split("export async function peekChanges")[1].split("export async function collectChanges")[0];
  assert.doesNotMatch(peek, /writeSince/, "looking does not mark it as seen");
});

test("only a regular who has checked in today is asked", () => {
  assert.equal(isRegular({ checkedInToday: true, streak: 5, lifetime: 10 }), true);
  assert.equal(isRegular({ checkedInToday: true, streak: 1, lifetime: 50 }), true);
  assert.equal(isRegular({ checkedInToday: false, streak: 9, lifetime: 90 }), false);
  assert.equal(isRegular({ checkedInToday: true, streak: 2, lifetime: 12 }), false);
});
