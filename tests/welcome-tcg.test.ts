// nv1, the new-visitor "Shop on TCGplayer" pop-up (owner, 2027-01-01; lib/welcome-tcg.ts): one per new visitor, tagged, easy to close, and
// never a tab nobody asked for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLACEMENTS, tcgplayerAffiliateUrl, tcgplayerSearchUrl } from "../src/lib/affiliate";
import { isNewVisitor, overlaps, welcomeBox, welcomeDue, welcomePathAllowed, welcomePicks } from "../src/lib/welcome-tcg";
import { XP_TESTS } from "../src/lib/xp";

const src = readFileSync("src/components/WelcomeTcg.tsx", "utf8");
const t = (slug: string, name: string, priceCents: number, kind?: string) => ({ slug, name, priceCents, kind });

test("only a browser on its first day here", () => {
  const now = new Date(2027, 0, 3, 12);
  assert.ok(isNewVisitor('{"f":"2027-01-03","l":"2027-01-03","n":1}', now));
  assert.ok(!isNewVisitor('{"f":"2026-12-20","l":"2027-01-03","n":4}', now));
  assert.ok(!isNewVisitor(null, now));
});

test("a phone never meets it on the first page (Google's pop-up rule); a computer only after scrolling", () => {
  assert.ok(!welcomeDue({ page: 1, phone: true, scrolled: 9 }));
  assert.ok(welcomeDue({ page: 2, phone: true, scrolled: 0 }));
  assert.ok(!welcomeDue({ page: 1, phone: false, scrolled: 0.2 }));
  assert.ok(welcomeDue({ page: 1, phone: false, scrolled: 1 }));
});

test("never on a product page, a plan, an account, the cart or a form", () => {
  for (const p of ["/us/p/x-box", "/premium", "/account", "/cart", "/contact"]) assert.ok(!welcomePathAllowed(p), p);
  for (const p of ["/", "/us", "/us/type/booster-boxes", "/us/guides/x"]) assert.ok(welcomePathAllowed(p), p);
});

test("three sealed products, a case first, never a single; fewer than three: no pop-up", () => {
  const pool = [t("a-box", "A Box", 15000), t("card", "Card", 90000, "single"), t("b-bundle", "B Bundle", 5000), t("a-case", "A Box Case", 90000), t("c-box", "C Box", 20000)];
  const picks = welcomePicks(pool, []);
  assert.deepEqual(picks.map((x) => x.slug), ["a-case", "a-box", "b-bundle"]);
  assert.deepEqual(welcomePicks(pool.slice(0, 3), []), []);
  const sets = [t("foundations-case", "Foundations Box Case", 90000), t("foundations-box", "Foundations Box", 15000), t("aetherdrift-box", "Aetherdrift Box", 15000), t("karlov-box", "Karlov Box", 15000)];
  assert.deepEqual(welcomePicks(sets, []).map((x) => x.slug), ["foundations-case", "aetherdrift-box", "karlov-box"], "three sets");
  assert.ok(welcomePicks(sets, ["foundations-play-booster-box"]).some((x) => x.slug === "foundations-box"), "their own set");
});

test("the box it must keep clear of buy buttons", () => {
  const b = welcomeBox(1440, 900, 0);
  assert.equal(b.right, 1424);
  assert.ok(overlaps(b, { left: 1300, right: 1400, top: 700, bottom: 740 }));
  assert.ok(!overlaps(b, { left: 800, right: 900, top: 700, bottom: 740 }));
});

test("links only: tagged, sponsored, labelled Ad; no window opened by script, no lock, no countdown, never Premium", () => {
  assert.ok((PLACEMENTS as readonly string[]).includes("welcome-tcg"));
  for (const u of [tcgplayerAffiliateUrl("https://www.tcgplayer.com/product/1", "us", "welcome-tcg"), tcgplayerSearchUrl("", "us", "welcome-tcg")]) assert.match(u, /mtg-us-welcome-tcg/);
  assert.doesNotMatch(src, /window\.open\(|location\.(?:href|assign)|aria-modal="true"|overflow = |document\.addEventListener\("click"/);
  assert.match(src, /ad-pill">Ad</);
  assert.match(src, /aria-label="Close"/);
  assert.match(src, /<NoPopupsForPremium>/);
  assert.match(src, /Shop on TCGplayer/);
});

test("nv1 runs 14 days against a holdout, and both arms are counted before the card is drawn", () => {
  const x = XP_TESTS.find((y) => y.id === "nv1")!;
  assert.deepEqual([...x.arms], ["off", "on"]);
  assert.ok(Date.parse(x.end) - Date.parse(x.start) <= 14 * 864e5);
  assert.ok(src.indexOf("xpSeen(WELCOME_ID)") < src.indexOf('xpArm(WELCOME_ID) !== "on"'));
});
