// The home pages' top (owner, 2026-12-28): the ads right under the hero and inside it, the falling cards, the giveaway's small sign.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { PLACEMENTS } from "../src/lib/affiliate";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const HOMES = ["src/app/(site)/page.tsx", "src/app/[region]/page.tsx"];
const ads = read("src/components/HomeAds.tsx");
const kit = read("src/components/HomeAdsKit.tsx");
const adCss = read("src/components/home-ads.css");
const css = read("src/app/globals.css");
const show = css.slice(css.indexOf("show:start"), css.indexOf("show:end"));

test("every home: the hero with its sign and its ad, then the two ad cards straight under it", () => {
  for (const f of HOMES) {
    const page = read(f);
    const hero = page.slice(page.indexOf("<Hero\n"), page.indexOf("</Hero>"));
    assert.match(hero, /sign=\{<GiveawaySign \/>\}/, f);
    assert.match(hero, /ad=\{<(Soft)?HeroAd /, f);
    assert.match(page.slice(page.indexOf("</Hero>")), /^<\/Hero>\s*(\{\/\*[^}]*\*\/\}\s*)?<(Soft)?BrowseAds /, f);
  }
});

test("the ads are tagged, labelled, browser-only links at a reserved height, and never Amazon", () => {
  for (const p of ["home-browse-", "home-hero-"]) assert.equal((PLACEMENTS as readonly string[]).filter((x) => x.startsWith(p)).length, 3, p);
  assert.match(ads, /<OutboundLink[^>]*rel=\{REL_SPONSORED\}/);
  assert.match(ads, /tcgAdPrice\(t\.priceCents, region\)/, "TCGplayer's price stays in US$");
  assert.doesNotMatch((ads + kit).replace(/\/\/.*$/gm, ""), /amazon/i);
  assert.equal((kit.match(/className="ha-ad"/g) ?? []).length, 2, "the small Ad label, on both");
  assert.match(kit, /\{mounted && sides\.map/);
  assert.match(kit, /\{mounted && tcg &&/);
  assert.match(adCss, /\.ha-browse\s*\{[^}]*height: 15rem/);
  assert.match(adCss, /\.ha-hero\s*\{[^}]*height: 3.75rem/);
});

test("the falling cards: transform, opacity and filter only, three on a phone, still under reduced motion", () => {
  assert.match(read("src/components/home/Hero.tsx"), /export const RAIN = 8;/);
  assert.match(show, /\.show-drop/);
  // The sheen slides a background: a computer only, never under 1024px (tests/hero-phone.test.ts).
  for (const k of show.matchAll(/@keyframes [\w-]+ \{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) if (!k[0].startsWith("@keyframes show-sheen")) assert.doesNotMatch(k[1], /\b(top|left|width|height|margin|background(-position)?)\s*:/, k[0].slice(0, 60));
  assert.match(css, /prefers-reduced-motion/);
});

test("the giveaway is one small link in the hero, open or just drawn, and nothing between rounds", () => {
  const sign = read("src/components/giveaway/GiveawaySign.tsx");
  assert.match(sign, /className="gw-sign/);
  assert.match(sign, /return null/);
  for (const f of HOMES) assert.doesNotMatch(read(f), /home-give|GiveawayHomeBanner|GiveawayStrip|SignInSlides/, f);
  assert.ok(!existsSync(new URL("../src/components/giveaway/GiveawayHomeBanner.tsx", import.meta.url)));
  assert.doesNotMatch(css, /\.home-give/);
});
