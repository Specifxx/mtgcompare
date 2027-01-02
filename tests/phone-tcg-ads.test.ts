import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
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
  const { PHONE_TCG_UNTIL, PHONE_TCG_HIDE, PHONE_TCG_ON } = await import("../src/components/InlineAds");
  const { GUTTER_ADS_ON, GUTTER_MIN } = await import("../src/components/GutterAds");
  assert.equal(PHONE_TCG_ON, true);
  assert.equal(PHONE_TCG_UNTIL, GUTTER_MIN);
  assert.equal(PHONE_TCG_HIDE, GUTTER_ADS_ON ? `min-[${GUTTER_MIN}px]:hidden` : "");
  const s = code("src/components/InlineAds.tsx");
  const strip = s.slice(s.indexOf("function PhoneTcgAds"));
  assert.match(strip, /useRailTiles\(\)/, "the rails' own sealed picks");
  assert.match(strip, /PHONE_TCG_HIDE/);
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

// 30 Dec 2026 (owner: "Why are the TCGPlayer ads listings at the bottom of every page. They should be higher up or on the sides").
test("the strip leads the page: under the title below the rails' width, compact, its own placement, height reserved", async () => {
  const s = read("src/components/TitleAds.tsx");
  assert.match(s, /PHONE_TCG_HIDE/, "hidden where the side rails show");
  assert.match(s, /ad-pill">Ad</);
  assert.equal(s.match(/height: TITLE_ADS_H/g)?.length, 3, "the same height before, while eBay's listings load and after it draws (CLS 0)");
  assert.match(s, /CORE_QUIET/);
  assert.doesNotMatch(s.replace(/\/\/.*$/gm, ""), /amazon|\bfixed\b|sticky/i);
  assert.match(read("src/lib/affiliate.ts"), /"phone-tcg-top"/);
  const { TITLE_ADS_ON } = await import("../src/components/TitleAds");
  const { GUTTER_ADS_ON } = await import("../src/components/GutterAds");
  assert.ok(TITLE_ADS_ON);
  assert.equal(GUTTER_ADS_ON, false, "no side rails (owner, 2027-01-01: \"if not we can get rid of them\")");
  assert.equal((await import("../src/components/InlineAds")).PHONE_TCG_HIDE, "", "so the strip shows at every width");
});

test("every list, set, guide and tool page has the strip once, never above its title", () => {
  const found = readdirSync(new URL("../src/app/", import.meta.url), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx") && read(`src/app/${f}`).includes("<TitleAds"));
  assert.ok(found.length >= 25, `${found.length} pages`);
  for (const f of found) {
    const t = read(`src/app/${f}`);
    const at = t.indexOf("<TitleAds");
    const h1 = t.search(/<h1|<ListHead|<PageHead|<HubHead|<ToolIntro/);
    assert.ok(h1 === -1 || h1 < at, `${f}: under the title`);
  }
  for (const f of ["src/app/[region]/page.tsx", "src/app/(site)/page.tsx", "src/app/[region]/p/[slug]/page.tsx"]) assert.doesNotMatch(read(f), /<TitleAds/, `${f} has its own places`);
});

test("no ad above a title or a hero (owner, 2026-12-21: the top banner is gone for good)", () => {
  for (const f of ["src/app/[region]/page.tsx", "src/app/(site)/page.tsx"]) {
    const t = read(f);
    assert.ok(t.indexOf("InlineAds ") === -1 || t.indexOf("InlineAds tiles") > t.indexOf("<Hero") || t.indexOf("<InlineAds ") > t.indexOf("<Hero"));
    assert.doesNotMatch(t, /PHONE_TOP_ON/);
  }
});

test("product pages keep one block after the prices and their chart; the sealed list has none under its results", () => {
  const p = read("src/app/[region]/p/[slug]/page.tsx");
  assert.equal(p.match(/<InlineAds /g)?.length, 1, "one block");
  const at = p.indexOf("<InlineAds ");
  assert.ok(at > p.indexOf('id="history"') && at > p.indexOf('<Section id="prices"') && at < p.indexOf('aria-labelledby="about-h"'), "after the prices and the chart, before the reading matter");
  assert.match(p, /<InlineAds [^>]*about=\{set\}/);
  assert.match(read("src/app/[region]/sets/[set]/page.tsx"), /<TitleAds tiles=\{tcgTiles\} about=\{s\}/);
  assert.doesNotMatch(read("src/app/[region]/sealed/Browse.tsx"), /<InlineAds /);
});

test("the headline names the set only when at least three of its tiles really are from it", async () => {
  const { phoneTcgHeadline } = await import("../src/components/InlineAds");
  const own = (i: number) => ({ ...tile(i), set: "my-set" });
  const about = { slug: "my-set", name: "My Set" };
  assert.equal(phoneTcgHeadline([own(1), own(2), own(3), tile(4)], about), "My Set");
  assert.equal(phoneTcgHeadline([own(1), own(2), tile(3), tile(4)], about), "Popular sealed and singles");
  assert.equal(phoneTcgHeadline([own(1), own(2), own(3)]), "Popular sealed and singles");
});

// 2 Jan 2027 (owner: "why is the tcgplayer ad still at the bottom for some pages"): a region page without the strip fell back to the
// layout's block under the content. The fallback is gone, so every region page has the strip, or its own places.
test("no layout draws an ad block under the content, and every region page has the strip", () => {
  assert.doesNotMatch(read("src/app/[region]/layout.tsx"), /<(Layout|Soft)?InlineAds/);
  assert.doesNotMatch(read("src/components/InlineAds.tsx"), /LayoutInlineAds/);
  const comps = readdirSync(new URL("../src/components/", import.meta.url), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx") && read(`src/components/${f}`).includes("<TitleAds"))
    .flatMap((f) => [f.replace(/^.*\/|\.tsx$/g, ""), `from "@/components/${f.slice(0, -4)}`]);
  const bare = readdirSync(new URL("../src/app/[region]/", import.meta.url), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith("page.tsx") && f !== "page.tsx" && f !== "p/[slug]/page.tsx")
    .filter((f) => {
      const t = read(`src/app/[region]/${f}`);
      return !t.includes("<TitleAds") && !/redirect\(/i.test(t) && !/from "[^"]*(?:Browse|StoreListing)"/.test(t) && !comps.some((n) => t.includes(n.startsWith("from ") ? n : `<${n}`));
    });
  assert.deepEqual(bare, []);
});

test("the pages with no region have the strip with products in it, not an empty box", () => {
  for (const p of ["collection", "cart", "watches", "price-report", "events"]) assert.match(read(`src/app/(site)/${p}/page.tsx`), /<TitleAds/, p);
  assert.match(read("src/components/TitleAds.tsx"), /fetch\("\/api\/ad-tiles"\)/);
  assert.match(read("src/app/api/ad-tiles/route.ts"), /s-maxage=21600/);
});
