import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The phone TCGplayer strip (owner, 2026-12-08): under the rails' width, the in-page mounts show the rails' sealed picks, most popular first.
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const tile = (i: number) => ({ slug: `s${i}`, name: `Box ${i}`, imageUrl: `https://img/${i}.jpg`, priceCents: 1000 * i, url: `https://www.tcgplayer.com/product/${i}` });

test("the strip keeps the rails' order (most popular first), up to eight, placement phone-tcg, and none under two", async () => {
  const { phoneTcgTiles, PHONE_TCG_MAX } = await import("../src/components/InlineAds");
  const items = phoneTcgTiles([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(tile), "us");
  assert.equal(items.length, PHONE_TCG_MAX);
  assert.deepEqual(items.map((t) => t.title), ["Box 1", "Box 2", "Box 3", "Box 4", "Box 5", "Box 6", "Box 7", "Box 8"]);
  assert.match(items[0].href, /phone-tcg/);
  assert.match(phoneTcgTiles([tile(1), tile(2)], "au")[0].price, /^US/);
  assert.deepEqual(phoneTcgTiles([tile(1)], "us"), []);
});

test("it hands over to the rails at exactly their width, is TCGplayer only, labelled, sponsored and never floats", async () => {
  const { PHONE_TCG_UNTIL, phoneTcgHide, PHONE_TCG_ON } = await import("../src/components/InlineAds");
  const { GUTTER_ADS_ON, GUTTER_MIN } = await import("../src/components/GutterAds");
  assert.equal(PHONE_TCG_ON, true);
  assert.equal(PHONE_TCG_UNTIL, GUTTER_MIN);
  const { CORE_QUIET } = await import("../src/lib/core-quiet");
  const { PHONE_TOP_ON } = await import("../src/components/PhoneTopAd");
  assert.equal(phoneTcgHide(), [PHONE_TOP_ON && !CORE_QUIET ? "max-md:hidden" : "", GUTTER_ADS_ON ? `min-[${GUTTER_MIN}px]:hidden` : ""].filter(Boolean).join(" "));
  const s = code("src/components/InlineAds.tsx");
  const strip = s.slice(s.indexOf("function PhoneTcgAds"));
  assert.match(strip, /useRailTiles\(\)/, "the rails' own sealed picks");
  assert.match(strip, /phoneTcgHide\(\)/);
  assert.match(strip, /placement=\{PHONE\}/);
  assert.match(strip, /rel=\{REL_SPONSORED\}/);
  assert.match(strip, /Ad\. \{AFFILIATE_NOTE_SHORT\}/);
  assert.match(strip, /h-\[286px\] sm:h-\[300px\]/, "height reserved in the server HTML (CLS 0)");
  assert.match(strip, /<div className="mt-2 h-\[15px\]" \/>/, "the placeholder keeps the note's 8px gap, so it is exactly the drawn height");
  assert.doesNotMatch(strip, /amazon|ebay|\bfixed\b|sticky/i);
  assert.match(s, /return PHONE_TCG_ON \? <PhoneTcgAds/);
  assert.match(read("src/lib/affiliate.ts"), /"phone-tcg"/);
  assert.match(read("src/app/[region]/layout.tsx"), /<RailTilesProvider tiles=\{rail\}>/);
});

test("phones see the strip at the top, in the first screen, not below the content (owner, 2026-12-10)", () => {
  const s = code("src/components/PhoneTopAd.tsx");
  assert.match(s, /PHONE_TOP_ON = false;/, "the top banner ad is gone for good (owner, 2026-12-21)");
  assert.match(s, /md:hidden/, "phones only; the lower strip takes over from md");
  assert.match(s, /PHONE_TOP_H = 116/);
  assert.match(s, /style=\{\{ height: PHONE_TOP_H \}\}/, "same height before and after it draws (CLS 0)");
  assert.match(s, /useRailTiles\(\)/);
  assert.match(s, /rel=\{REL_SPONSORED\}/);
  assert.match(s, /ad-pill">Ad</);
  assert.doesNotMatch(s, /amazon|ebay|\bfixed\b|sticky/i);
  const layout = code("src/app/[region]/layout.tsx");
  assert.ok(layout.indexOf("<PhoneTopAd") > -1 && layout.indexOf("<PhoneTopAd") < layout.indexOf("{children}"), "above the page");
  const landing = code("src/app/(site)/page.tsx");
  assert.ok(landing.indexOf("<PhoneTopAd") > -1 && landing.indexOf("<PhoneTopAd") < landing.indexOf("<Hero\n"), "above the hero");
  assert.match(read("src/lib/affiliate.ts"), /"phone-tcg-top"/);
});

// 27 Dec 2026 (owner: "smarter ad placements"): the one block sits where people decide, with the page's own set first, at every width.
test("the one block draws at every width while the rails and the top strip are off, and hides only where one of them shows", () => {
  const s = read("src/components/InlineAds.tsx");
  assert.match(s, /PHONE_TOP_ON && !CORE_QUIET \? "max-md:hidden" : ""/);
  assert.match(s, /GUTTER_ADS_ON \? "min-\[1440px\]:hidden" : ""/);
});

test("product pages put it right after the prices and their chart, set pages after the products, the sealed list under its results", () => {
  const p = read("src/app/[region]/p/[slug]/page.tsx");
  assert.equal(p.match(/<InlineAds /g)?.length, 1, "one block");
  const at = p.indexOf("<InlineAds ");
  assert.ok(at > p.indexOf('id="history"') && at > p.indexOf('<Section id="prices"') && at < p.indexOf('aria-labelledby="about-h"'), "after the prices and the chart, before the reading matter");
  assert.match(p, /<InlineAds [^>]*about=\{set\}/);
  const s = read("src/app/[region]/sets/[set]/page.tsx");
  assert.equal(s.match(/<InlineAds /g)?.length, 1, "one block");
  assert.ok(s.indexOf("<InlineAds ") > s.indexOf('<Section id="products"') && s.indexOf("<InlineAds ") < s.indexOf('aria-labelledby="about-set"'));
  assert.match(s, /<InlineAds [^>]*about=\{s\}/);
  const b = read("src/app/[region]/sealed/Browse.tsx");
  assert.equal(b.match(/<InlineAds /g)?.length, 1, "one block");
  assert.ok(b.indexOf("<InlineAds ") > b.indexOf("<BrowseGrid"), "never above the results");
});

test("the headline names the set only when at least three of its tiles really are from it", async () => {
  const { phoneTcgHeadline } = await import("../src/components/InlineAds");
  const own = (i: number) => ({ ...tile(i), set: "my-set" });
  const about = { slug: "my-set", name: "My Set" };
  assert.equal(phoneTcgHeadline([own(1), own(2), own(3), tile(4)], about), "My Set");
  assert.equal(phoneTcgHeadline([own(1), own(2), tile(3), tile(4)], about), "Popular sealed and singles");
  assert.equal(phoneTcgHeadline([own(1), own(2), own(3)]), "Popular sealed and singles");
});
