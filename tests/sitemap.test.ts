import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGION_LIST, REGIONS } from "../src/lib/regions";
import { regionOfSitemapId, regionSitemap, SITEMAP_IDS, SITEMAP_STORE_PAGES, sitemapIdOf, STATIC_SITEMAP_ID, staticSitemap } from "../src/lib/sitemap";
import { SITE_URL } from "../src/lib/site";
import { STORES } from "../src/lib/stores";
import { GUIDE_BY_SLUG, GUIDE_NOINDEX_IN, GUIDES, guideCopyIndexable, guideRegions } from "../src/content/guides";
import { COUNTRY_GUIDE } from "../src/content/guides/country-prices";
import { RELEASES_NOINDEX_IN, releasesIndexed, SETS_INDEX_NOINDEX_IN, setsIndexIndexed, TYPE_NOINDEX_IN, typeCopyIndexable } from "../src/lib/index-tiers";
import { PRODUCT_TYPES } from "../src/lib/sealed-title";
import { POSTS, postPath } from "../src/lib/blog";

const onSite = (entries: { url: string }[]) => {
  for (const e of entries) {
    assert.ok(e.url === SITE_URL || e.url.startsWith(`${SITE_URL}/`), `not on SITE_URL: ${e.url}`);
    assert.ok(!e.url.includes("dexcompare.com"), e.url);
    assert.ok(!/\/\/[^/]+\/.*\/\//.test(e.url), `double slash: ${e.url}`);
  }
};

test("SITE_URL has no trailing slash and defaults to mtgcompare.app", () => {
  assert.ok(!SITE_URL.endsWith("/"));
  if (!process.env.NEXT_PUBLIC_SITE_URL) assert.equal(SITE_URL, "https://mtgcompare.app");
});

test("sitemap ids: 0 = static, 1..7 = REGION_LIST order, 8..20 = card prices", () => {
  assert.deepEqual(
    SITEMAP_IDS.map((s) => s.id),
    Array.from({ length: 21 }, (_, i) => i),
  );
  assert.equal(STATIC_SITEMAP_ID, 0);
  assert.equal(sitemapIdOf("au"), 1);
  assert.equal(sitemapIdOf("us"), 2);
  assert.equal(regionOfSitemapId(3)?.region, "uk");
  assert.equal(regionOfSitemapId(0), null);
  assert.equal(regionOfSitemapId(8), null);
  for (const r of REGION_LIST) assert.equal(regionOfSitemapId(sitemapIdOf(r.region))?.region, r.region);
});

test("static sitemap: root, trust pages, every region's landing pages, the store directories but no store page; all on SITE_URL", () => {
  const when = new Date("2026-09-25T07:54:42Z");
  const entries = staticSitemap({ AU: when });
  onSite(entries);
  const urls = new Set(entries.map((e) => e.url));
  for (const p of ["", "/about", "/terms", "/privacy", "/contact"]) assert.ok(urls.has(`${SITE_URL}${p}`), p);
  for (const r of REGION_LIST) for (const p of ["", "/sealed", ...(setsIndexIndexed(r.region) ? ["/sets"] : []), "/stores", ...(releasesIndexed(r.region) ? ["/releases"] : []), "/deals", "/compare-magic-sealed-prices", "/cheapest-packs", "/this-week", "/guides"]) assert.ok(urls.has(`${SITE_URL}/${r.region}${p}`), `${r.region}${p}`);
  const at = (p: string) => entries.find((e) => e.url === `${SITE_URL}${p}`)!;
  assert.deepEqual([at("/au/deals").changeFrequency, at("/au/deals").priority, at("/au/deals").lastModified], ["daily", 0.7, when]);
  assert.deepEqual([at("/au/compare-magic-sealed-prices").changeFrequency, at("/au/compare-magic-sealed-prices").priority, at("/au/compare-magic-sealed-prices").lastModified], ["daily", 0.7, when]);
  assert.deepEqual([at("/au/cheapest-packs").changeFrequency, at("/au/cheapest-packs").priority], ["daily", 0.6]);
  assert.deepEqual([at("/au/this-week").changeFrequency, at("/au/this-week").priority], ["daily", 0.5]);
  assert.deepEqual([at("/au/guides").changeFrequency, at("/au/guides").priority, at("/au/guides").lastModified], ["weekly", 0.5, undefined], "an editorial index: no import-time lastmod");
  assert.equal(SITEMAP_STORE_PAGES, false);
  for (const s of STORES) assert.ok(!urls.has(`${SITE_URL}/${s.market.toLowerCase()}/stores/${s.key}`), `${s.key} is not listed`);
  assert.equal(entries.find((e) => e.url === `${SITE_URL}/au`)?.lastModified, when);
  assert.equal(entries.find((e) => e.url === `${SITE_URL}/us`)?.lastModified, undefined);
  assert.equal(urls.size, entries.length, "no duplicate URLs");
});

test("static sitemap: store pages stay out whatever the active list says; the directories stay (SEO-4, 2026-11-10)", () => {
  const entries = staticSitemap({}, STORES.map((s) => s.key));
  onSite(entries);
  assert.equal(entries.filter((e) => /\/stores\/[^/]+$/.test(e.url)).length, 0);
  for (const r of REGION_LIST) assert.ok(entries.some((e) => e.url === `${SITE_URL}/${r.region}/stores`), "the directory pages stay");
  assert.equal(staticSitemap({}).filter((e) => /\/stores\/[^/]+$/.test(e.url)).length, 0);
});

test("region sitemap: known types and sets only, every comparable product, all on SITE_URL", () => {
  const entries = regionSitemap(REGIONS.uk, {
    typeLabels: ["Play Booster Box", "Collector Booster Box", "Not A Type"],
    setCodes: ["blb", "no-such-set"],
    productSlugs: ["a-box", "b-cbb"],
    lastmod: null,
  });
  onSite(entries);
  const urls = entries.map((e) => e.url);
  // The UK Play Booster Box copy is on TYPE_NOINDEX_IN (page scorecard, 2026-11-30), so it is left out.
  assert.deepEqual(urls, [
    `${SITE_URL}/uk/type/collector-booster-boxes`,
    `${SITE_URL}/uk/sets/bloomburrow`,
    `${SITE_URL}/uk/p/a-box`,
    `${SITE_URL}/uk/p/b-cbb`,
  ]);
  assert.ok(entries.every((e) => e.lastModified === undefined));
});

test("region sitemap: nothing comparable → empty, never a guess", () => {
  assert.deepEqual(regionSitemap(REGIONS.sg, { typeLabels: [], setCodes: [], productSlugs: [], lastmod: null }), []);
});

test("static sitemap: every guide in each indexed region it is offered in, and nowhere else (the MSRP guide is US-only)", () => {
  const entries = staticSitemap({});
  onSite(entries);
  const urls = new Set(entries.map((e) => e.url));
  for (const g of GUIDES) {
    for (const r of REGION_LIST) {
      const u = `${SITE_URL}/${r.region}/guides/${g.slug}`;
      const listed = guideRegions(g).includes(r.region) && ["us", "au", "uk", "ca"].includes(r.region) && guideCopyIndexable(g, r.region);
      assert.equal(urls.has(u), listed, u);
    }
  }
  assert.ok(urls.has(`${SITE_URL}/us/guides/magic-msrp`));
  // The one by-country page at its region-less URL, and the blog.
  assert.ok(urls.has(`${SITE_URL}/blog`) && urls.has(`${SITE_URL}/blog/magic-star-trek-release-date-products`));
  assert.equal(entries.filter((e) => e.url === `${SITE_URL}/guides/magic-booster-box-prices-by-country`).length, 1);
  assert.equal(`${SITE_URL}${COUNTRY_GUIDE.path}`, `${SITE_URL}/guides/magic-booster-box-prices-by-country`);
  assert.ok(!urls.has(`${SITE_URL}/au/guides/magic-msrp`));
  const at = entries.find((e) => e.url === `${SITE_URL}/us/guides/how-many-packs-in-magic-products`)!;
  // lastmod is the guide's editorial `updated` date, never the import time.
  assert.deepEqual([at.changeFrequency, at.priority, at.lastModified], ["weekly", 0.6, new Date(`${GUIDE_BY_SLUG.get("how-many-packs-in-magic-products")!.updated}T00:00:00Z`)], "editorial lastmod");
  // The exception is a ranked guide: its list is redone at each import, so it carries that day (2026-12-23).
  const read = new Date("2026-12-23T01:36:00Z");
  const dated = staticSitemap({ US: read, UK: read }).filter((e) => e.url.includes("/guides/") && (e.lastModified as Date | undefined)?.getTime() === read.getTime());
  assert.deepEqual(dated.map((e) => [e.url.replace(SITE_URL, ""), e.changeFrequency]).sort(), [["/uk/guides/best-mtg-booster-boxes-to-buy", "daily"], ["/us/guides/best-mtg-booster-boxes-to-buy", "daily"]]);
  for (const r of REGION_LIST) for (const p of ["/deals", "/cheapest-packs", "/black-friday", "/tools"]) assert.ok(urls.has(`${SITE_URL}/${r.region}${p}`), `${r.region}${p}`);
  assert.equal(urls.size, entries.length, "no duplicate URLs");
});

test("the creators hub is in the sitemap and no longer redirected to /about (off the short footer since 2026-11-19)", async () => {
  const { staticSitemap } = await import("../src/lib/sitemap");
  const { footerColumns } = await import("../src/components/Footer");
  const { SITE_URL } = await import("../src/lib/site");
  assert.ok(staticSitemap({}).some((u) => u.url === `${SITE_URL}/creators`));
  assert.ok(Array.isArray(footerColumns(null)));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const cfg = require("../next.config.js") as { redirects: () => Promise<{ source: string; destination: string }[]> };
  const rules = await cfg.redirects();
  assert.ok(!rules.some((r) => r.destination === "/about" && /creators/.test(r.source)), "/creators is a page, not a redirect");
  assert.ok(rules.some((r) => r.source === "/creators/:rest+" && r.destination === "/creators"));
});

test("static sitemap: guide copies on GUIDE_NOINDEX_IN are left out, their US copy stays (page scorecard, 2026-11-23)", () => {
  const urls = new Set(staticSitemap({}).map((e) => e.url));
  const pairs = Object.entries(GUIDE_NOINDEX_IN);
  assert.ok(pairs.length > 0);
  for (const [slug, regions] of pairs) {
    const g = GUIDE_BY_SLUG.get(slug)!;
    assert.ok(g, `${slug} is a guide`);
    assert.ok(!regions!.includes("us"), `${slug}: the US copy is never noindexed here (US-first)`);
    assert.ok(guideCopyIndexable(g, "us"));
    assert.ok([...urls].some((u) => u.endsWith(`/us/guides/${slug}`)), `${slug}: US copy listed`);
    for (const r of regions!) {
      assert.equal(guideCopyIndexable(g, r), false);
      assert.ok(![...urls].some((u) => u.endsWith(`/${r}/guides/${slug}`)), `${slug}: ${r} copy not listed`);
    }
  }
});

test("static sitemap: release calendar copies on RELEASES_NOINDEX_IN and noindex blog posts are left out (page scorecard, 2026-11-23)", () => {
  const urls = new Set(staticSitemap({}).map((e) => e.url));
  assert.ok(RELEASES_NOINDEX_IN.length > 0);
  assert.ok(!RELEASES_NOINDEX_IN.includes("us"), "the US release calendar is never noindexed here (US-first)");
  assert.ok([...urls].some((u) => u.endsWith("/us/releases")), "US calendar listed");
  for (const r of RELEASES_NOINDEX_IN) {
    assert.equal(releasesIndexed(r), false);
    assert.ok(![...urls].some((u) => u.endsWith(`/${r}/releases`)), `${r} calendar not listed`);
  }
  const hidden = POSTS.filter((p) => p.noindex);
  assert.deepEqual(hidden.map((p) => p.slug), ["magic-star-trek-commander-decks"]);
  for (const p of POSTS) assert.equal(urls.has(`${SITE_URL}${postPath(p.slug)}`), !p.noindex, p.slug);
});

test("type pages: copies on TYPE_NOINDEX_IN are noindex, left out of the sitemap and hreflang; the US copy stays (page scorecard, 2026-11-30)", () => {
  const pairs = Object.entries(TYPE_NOINDEX_IN);
  assert.ok(pairs.length > 0);
  for (const [slug, regions] of pairs) {
    const t = PRODUCT_TYPES.find((x) => x.slug === slug);
    assert.ok(t, `${slug} is a product type`);
    assert.ok(!regions.includes("us"), `${slug}: the US copy is never noindexed here (US-first)`);
    assert.equal(typeCopyIndexable(slug, "us"), true);
    for (const r of regions) {
      assert.equal(typeCopyIndexable(slug, r), false);
      const region = REGIONS[r as keyof typeof REGIONS];
      assert.ok(region, `${r} is a region`);
      const listed = regionSitemap(region, { typeLabels: [t.label], setCodes: [], productSlugs: [], lastmod: new Date("2026-12-01T00:00:00Z") }).map((e) => e.url);
      assert.ok(!listed.some((u) => u.endsWith(`/${r}/type/${slug}`)), `${slug}: ${r} copy not in the sitemap`);
    }
    const usListed = regionSitemap(REGIONS.us, { typeLabels: [t.label], setCodes: [], productSlugs: [], lastmod: new Date("2026-12-01T00:00:00Z") }).map((e) => e.url);
    assert.ok(usListed.some((u) => u.endsWith(`/us/type/${slug}`)), `${slug}: US copy listed`);
  }
});

test("static sitemap: sets index copies on SETS_INDEX_NOINDEX_IN are left out; the US copy stays (page scorecard, 2026-12-14)", () => {
  const urls = new Set(staticSitemap({}).map((e) => e.url));
  assert.ok(!SETS_INDEX_NOINDEX_IN.includes("us"));
  assert.ok([...urls].some((u) => u.endsWith("/us/sets")));
  for (const r of SETS_INDEX_NOINDEX_IN) assert.ok(![...urls].some((u) => u.endsWith(`/${r}/sets`)), r);
});

test("/sitemap.xml is ONE flat list, never an index of files (2026-12-25: Google never read the files an index named)", async () => {
  const { flatSitemapXml, MAX_SITEMAP_URLS } = await import("../src/lib/sitemap");
  const day = new Date("2026-12-25T00:00:00Z");
  const xml = flatSitemapXml([{ url: "https://x.test/low", priority: 0.3 }, { url: "https://x.test/a?b=1&c=2", priority: 0.9, lastModified: day }, { url: "https://x.test/low", priority: 0.3 }]);
  assert.match(xml, /<urlset /);
  assert.doesNotMatch(xml, /<sitemapindex|<sitemap>/);
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]), ["https://x.test/a?b=1&amp;c=2", "https://x.test/low"], "most important first, each once");
  assert.match(xml, /<lastmod>2026-12-25T00:00:00\.000Z</);
  assert.throws(() => flatSitemapXml(Array.from({ length: MAX_SITEMAP_URLS + 1 }, (_, i) => ({ url: `https://x.test/${i}` }))), /one file may carry/);
  const route = readFileSync(new URL("../src/app/sitemap.xml/route.ts", import.meta.url), "utf8");
  assert.match(route, /flatSitemapXml\(parts\.flat\(\)\)/);
  assert.doesNotMatch(route, /<sitemapindex/);
});

test("a guide with the same words in every country has ONE copy in the sitemap, and the others name it as their canonical (2026-12-25)", async () => {
  const { guideHome } = await import("../src/content/guides");
  const urls = staticSitemap({}).map((e) => e.url);
  let homes = 0;
  for (const g of GUIDES) {
    const home = guideHome(g);
    if (!home) continue;
    homes++;
    assert.ok(guideRegions(g).includes(home), g.slug);
    assert.deepEqual(urls.filter((u) => u.endsWith(`/guides/${g.slug}`)), [`${SITE_URL}/${home}/guides/${g.slug}`], g.slug);
  }
  assert.ok(homes >= 15, `${homes} guides have a home copy`);
  const page = readFileSync(new URL("../src/app/[region]/guides/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /home \? \{ canonical: `\$\{SITE_URL\}\/\$\{home\}\/guides\/\$\{g\.slug\}` \}/);
  assert.match(page, /path: `\/\$\{guideHome\(g\) \?\? r\.region\}\/guides\/\$\{g\.slug\}`/, "the article's structured data names the same page");
});
