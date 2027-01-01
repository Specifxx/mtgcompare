// The indexing round (DexCompare 2026-10-25, ported 2026-10-28): which pages Google is asked to index, which the sitemap lists, and
// what is a real 404. Pure functions plus a few source checks on the pages that apply them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { regionSwitchFollow } from "../src/components/RegionSwitcher";
import { findBannedCopy } from "../src/lib/copy-rules";
import { prevNextSet } from "../src/lib/hub-copy";
import { detailIndexed, HEADLINE_TYPES, INDEXED_DETAIL_REGIONS, listings, productInSitemap, productNoindex, productTier } from "../src/lib/index-tiers";
import { productFaq, type FaqInput } from "../src/lib/product-faq";
import { dealsThin, movesThin, packsThin } from "../src/lib/section-thin";
import { SETS } from "../src/lib/sets";
import { regionSitemap, staticSitemap } from "../src/lib/sitemap";
import { REGIONS } from "../src/lib/regions";

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const stat = (inStockStores: number, listedStores: number, marketplaceOpen = false) => ({ inStockStores, listedStores, marketplaceOpen });

test("product tiers: strong, middle, thin, from the import's counts (2026-11-07: three listings to index)", () => {
  assert.equal(listings(stat(0, 1, true)), 2, "a store and the marketplace are two listings");
  // thin: fewer than three listings (0–2 stores)
  assert.equal(productTier(stat(1, 1), "Tin"), "thin");
  assert.equal(productTier(stat(2, 2), "Tin"), "thin", "two stores is a shelf, not a comparison");
  assert.equal(productTier(stat(0, 0, true), "Play Booster Box"), "thin", "TCGplayer alone");
  assert.equal(productTier(stat(0, 1, true), "Play Booster Box"), "thin");
  // strong: three in stock, or a headline product five stores list
  assert.equal(productTier(stat(3, 3), "Tin"), "strong");
  assert.equal(productTier(stat(0, 5), "Play Booster Box"), "strong", "a headline product listed by five stores, sold out");
  // middle: indexable, out of the sitemap
  assert.equal(productTier(stat(2, 3), "Blister"), "middle");
  assert.equal(productTier(stat(0, 4), "Play Booster Box"), "middle");
  assert.equal(productTier(stat(1, 2, true), "Collection"), "middle", "two stores and TCGplayer");
  for (const t of HEADLINE_TYPES) assert.equal(productTier(stat(0, 5), t), "strong", t);

  assert.equal(productNoindex(null, "Tin"), true, "no stats row here");
  assert.equal(productNoindex(stat(2, 2), "Tin"), true);
  assert.equal(productNoindex(stat(0, 3), "Tin"), false, "middle stays indexable");
  assert.equal(productInSitemap(stat(0, 3), "Tin"), false, "…but out of the sitemap");
  assert.equal(productInSitemap(stat(3, 3), "Tin"), true);
});

test("the product page's robots tag and hreflang set follow productNoindex", () => {
  const page = src("app/[region]/p/[slug]/page.tsx");
  assert.match(page, /const noindex = !detailIndexed\(r\.region\) \|\| productNoindex\(loaded\.here, p\.productType\);/);
  assert.match(page, /return detailIndexed\(x\.region\) && !productNoindex\(p\.stats\.find\(\(st\) => st\.market === x\.market\), p\.productType\);/);
});

test("a page held back for Google's sake tells Googlebot alone; a thin page tells every engine (2026-12-22)", async () => {
  const { pageMeta } = await import("../src/lib/seo");
  const page = { title: "t", description: "d", path: "/eu/p/x" };
  const hidden = { index: false, follow: true };
  assert.deepEqual(pageMeta({ ...page, noindex: "google" }).robots, { index: true, follow: true, googleBot: hidden });
  assert.deepEqual(pageMeta({ ...page, noindex: true }).robots, hidden);
  // No key at all when the page is open: `robots: undefined` would drop the layout's large-image tag.
  assert.equal("robots" in pageMeta({ ...page, noindex: false }), false);
  assert.equal("robots" in pageMeta(page), false);
  assert.match(src("app/[region]/p/[slug]/page.tsx"), /noindex: \(noindex \|\| !forGoogle\) && !productNoindex\(loaded\.here, p\.productType\) \? "google" : noindex,/);
});

test("the sitemap: strong products only; sets and types from three comparable products", () => {
  const route = src("app/sitemap.ts");
  assert.match(route, /productInSitemap\(r, r\.product\.productType\)/);
  assert.equal((route.match(/HAVING COUNT\(\*\) >= \$\{MIN_HUB_PRODUCTS\}/g) ?? []).length, 2);
  assert.match(route, /c >= MIN_HUB_PRODUCTS/);
  // regionSitemap itself lists what it is given
  const urls = regionSitemap(REGIONS.uk, { typeLabels: [], setCodes: [], productSlugs: ["a"], lastmod: null }).map((e) => e.url);
  assert.deepEqual(urls, ["https://mtgcompare.app/uk/p/a"]);
});

test("thin section pages: noindex by the same rule the sitemap leaves them out by", () => {
  assert.equal(dealsThin(5, 5), true);
  assert.equal(dealsThin(6, 0), false);
  assert.equal(dealsThin(0, 6), false);
  assert.equal(packsThin(2), true);
  assert.equal(packsThin(3), false);
  assert.equal(movesThin(2), true);
  assert.equal(movesThin(3), false);
  assert.match(src("app/[region]/deals/page.tsx"), /noindex: dealsThin\(deals\.length, leaders\.top10\.length\)/);
  assert.match(src("app/[region]/cheapest-packs/page.tsx"), /noindex: packsThin\(leaders\.top10\.length\)/);
  assert.match(src("app/[region]/price-moves/page.tsx"), /noindex: movesThin\(data\.up\.length \+ data\.down\.length\)/);
  const all = staticSitemap({}, undefined, "2026-10-25").map((e) => e.url);
  const some = staticSitemap({}, undefined, "2026-10-25", { uk: ["/price-moves", "/deals"], eu: ["/cheapest-packs"] }).map((e) => e.url);
  const gone = all.filter((u) => !some.includes(u));
  assert.deepEqual(gone.sort(), ["https://mtgcompare.app/eu/cheapest-packs", "https://mtgcompare.app/uk/deals", "https://mtgcompare.app/uk/price-moves"]);
});

test("empty set and type pages lead to the region's list, never an empty 200 (a 404 until 2026-12-22)", () => {
  const set = src("app/[region]/sets/[set]/page.tsx");
  assert.equal((set.match(/if \(!products\.length\) redirect\(`\/\$\{r\.region\}\/sets`\);/g) ?? []).length, 2, "generateMetadata and the page");
  assert.doesNotMatch(set, /noindex: products\.length === 0/);
  const type = src("app/[region]/type/[type]/page.tsx");
  assert.equal((type.match(/if \(!total\) redirect\(`\/\$\{r\.region\}\/sealed`\);/g) ?? []).length, 2);
  assert.match(type, /listedTypes\.has\(x\.label\)/, "the type row links only types listed here");
});

test("prevNextSet skips sets the region lists nothing of", () => {
  const i = 5;
  const code = SETS[i].code;
  assert.equal(prevNextSet(code).prev?.code, SETS[i + 1].code);
  const skip = new Set([SETS[i + 1].code, SETS[i - 1].code]);
  const { prev, next } = prevNextSet(code, (c) => !skip.has(c));
  assert.equal(prev?.code, SETS[i + 2].code);
  assert.equal(next?.code, SETS[i - 2].code);
  assert.deepEqual(prevNextSet(code, () => false), { prev: null, next: null });
});

test("the region switcher follows links to pages every region has, nofollow to the rest", () => {
  assert.equal(regionSwitchFollow("/au", "au"), true);
  assert.equal(regionSwitchFollow("/au/deals", "au"), true);
  assert.equal(regionSwitchFollow("/au/p/some-box", "au"), false);
  assert.equal(regionSwitchFollow("/au/sets/pitch-black", "au"), false);
  assert.equal(regionSwitchFollow("/about", null), true, "no region: the links go to region homes");
  // A soft page (no region of its own, showing the visitor's) judges its links as a page with no region.
  assert.match(src("components/RegionSwitcher.tsx"), /rel=\{r\.region !== region && !regionSwitchFollow\(pathname, soft \? null : region\) \? "nofollow" : undefined\}/);
  assert.match(src("components/MobileMenu.tsx"), /const from = soft \? null : region;[\s\S]*rel=\{!on && !regionSwitchFollow\(pathname, from\) \? "nofollow" : undefined\}/);
});

const base: FaqInput = {
  heading: "Magic: The Gathering Test Play Booster Box",
  market: "AU",
  inName: "Australia",
  adjective: "Australian",
  preorder: false,
  here: stat(3, 8),
  cheapest: { cents: 7995, storeName: "Shop A", marketplace: false },
  packs: 9,
  history: [],
  elsewhere: [
    { name: "United States", market: "US", inStockStores: 4, marketplaceOpen: true, lowestPriceCents: 4999 },
    { name: "Canada", market: "CA", inStockStores: 0, marketplaceOpen: false, lowestPriceCents: null },
  ],
};

test("product FAQ: answers from the page's data only, none without data, nothing banned", () => {
  const faq = productFaq(base);
  assert.deepEqual(
    faq.map((f) => f.q),
    ["Is Magic: The Gathering Test Play Booster Box in stock in Australia?", "How much is Magic: The Gathering Test Play Booster Box per booster pack?", "How much is Magic: The Gathering Test Play Booster Box in other regions?"],
    "no history question under MIN_DAYS of prices",
  );
  assert.match(faq[0].a, /^Yes: 3 of the 8 Australian stores we track that list it have it in stock at our latest check, from A\$79\.95\./);
  assert.match(faq[1].a, /9 booster packs.*A\$8\.88 a pack/);
  assert.match(faq[2].a, /United States \$49\.99 \(in stock at 4 stores\)/);
  assert.match(faq[2].a, /Sold out at the stores we track in Canada\./);

  const days = Array.from({ length: 10 }, (_, i) => ({ day: 20380 + i, cents: i === 4 ? null : 8000 - i * 10, stores: i === 4 ? 0 : 3 }));
  const withHistory = productFaq({ ...base, history: days });
  const h = withHistory.find((f) => /cost recently/.test(f.q))!;
  assert.match(h.a, /over the last 10 days.*ranged from A\$79\.10 .* to A\$80\.00 .*median of/);
  assert.match(h.a, /On 1 day no store had it in stock\./);

  const sold = productFaq({ ...base, here: stat(0, 2), cheapest: null, elsewhere: [] });
  assert.equal(sold.length, 1);
  assert.match(sold[0].a, /^Not at our latest check: all 2 Australian stores that list it are sold out\./);
  assert.equal(productFaq({ ...base, here: null, cheapest: null, packs: null, elsewhere: [] }).length, 0);
  // One number of stores on a page: its first line and table said "89 of 123", its first answer "89 of the 117" (22 Dec 2026).
  assert.match(src("app/[region]/p/[slug]/page.tsx"), /here: loaded\.here && \{ \.\.\.loaded\.here, inStockStores: openStores, listedStores: stores\.length \}/);

  for (const f of [...withHistory, ...sold, ...productFaq({ ...base, preorder: true })]) {
    assert.equal(findBannedCopy(`${f.q} ${f.a}`), null, f.a);
  }
});

test("product FAQ: the buyer's next questions (good time to buy, best value), facts only", () => {
  const days = Array.from({ length: 10 }, (_, i) => ({ day: 20380 + i, cents: 9000 + i * 10, stores: 3 }));
  const faq = productFaq({ ...base, history: days, setName: "Test Set", value: { text: "At A$8.88 a pack this is the cheapest way to buy Test Set packs in Australia today (booster box A$9.10 a pack)" } });
  const good = faq.find((f) => /good time to buy/.test(f.q))!;
  assert.match(good.a, /A\$79\.95, is 12% below the median of our daily snapshots over the last 10 days \(A\$90\.45\) and the lowest price in those snapshots\./);
  assert.match(good.a, /do not predict the next price/);
  const val = faq.find((f) => /best value/.test(f.q))!;
  assert.equal(val.q, "Is Magic: The Gathering Test Play Booster Box the best value way to buy Test Set packs?");
  assert.match(val.a, /^Yes, today: at A\$8\.88 a pack/);
  const not = productFaq({ ...base, setName: "Test Set", value: { text: "The booster box is cheaper per pack today: A$7.00 a pack", href: "/au/p/x" } });
  assert.match(not.find((f) => /best value/.test(f.q))!.a, /^Not today: the booster box is cheaper/);
  assert.equal(productFaq({ ...base, history: days, cheapest: { ...base.cheapest!, marketplace: true } }).some((f) => /good time/.test(f.q)), false, "never on a marketplace price");
  assert.equal(productFaq({ ...base }).some((f) => /good time/.test(f.q)), false, "never without MIN_DAYS of snapshots");
  for (const f of faq) assert.equal(findBannedCopy(`${f.q} ${f.a}`), null, f.a);
});

test("product FAQ: the MSRP question, only where Wizards published a price, and never a price for a box", () => {
  const us = { ...base, market: "US", inName: "the United States" } as FaqInput;
  const q = (f: { q: string }) => /MSRP/.test(f.q);
  assert.equal(productFaq(us).some(q), false, "no published price, no question");
  const box = productFaq({ ...us, msrp: { booster: "Play Booster", cents: 699 } }).find(q)!;
  assert.match(box.a, /sets no MSRP for the box, only for a single Play Booster: \$6\.99\. Today's cheapest in-stock box in the United States, \$79\.95, works out to \$8\.88 a pack\./);
  const bundle = productFaq({ ...us, msrp: { cents: 6999 } }).find(q)!;
  assert.match(bundle.a, /^\$69\.99, Wizards of the Coast's US list price\. Today's cheapest in-stock price in the United States is \$79\.95\./);
  assert.doesNotMatch(productFaq({ ...us, cheapest: null, msrp: { cents: 6999 } }).find(q)!.a, /Today/);
  for (const f of [box, bundle]) assert.equal(findBannedCopy(`${f.q} ${f.a}`), null, f.a);
});

test("internal links: every listed set from the region home, set-less strong products from their type page", () => {
  const home = src("app/[region]/page.tsx");
  assert.match(home, /<SetIndex r=\{r\} counts=\{setCounts\} types=\{listedTypes\} \/>/);
  const idx = src("components/SetIndex.tsx");
  assert.match(idx, /if \(!n\) continue;/, "only sets listed here (an empty set page is a 404)");
  const type = src("app/[region]/type/[type]/page.tsx");
  assert.match(type, /typeIndexRows\(r\.market, t\.label\)/);
  assert.match(type, /indexAll\.filter\(\(x\) => !shown\.has\(x\.slug\)\)/);
  const hub = src("lib/hub-data.ts");
  assert.match(hub, /p\.setCode == null/);
  assert.match(hub, /\.filter\(\(r\) => productInSitemap\(r, label\)\)/, "strong products only");
});

test("detail pages are indexed in the US, AU, UK and CA only (2026-11-08): NZ, SG and EU product, guide and tool pages are noindex", () => {
  assert.deepEqual([...INDEXED_DETAIL_REGIONS], ["us", "au", "uk", "ca"]);
  for (const r of ["nz", "sg", "eu"]) assert.equal(detailIndexed(r), false, r);
  for (const r of ["us", "au", "uk", "ca"]) assert.equal(detailIndexed(r), true, r);
  const page = src("app/[region]/p/[slug]/page.tsx");
  assert.match(page, /const noindex = !detailIndexed\(r\.region\) \|\| productNoindex/);
  assert.match(page, /return detailIndexed\(x\.region\) && !productNoindex/);
  assert.match(src("app/[region]/tools/[tool]/page.tsx"), /noindex: !detailIndexed\(r\.region\)/);
  // Guides: the same, and a copy on GUIDE_NOINDEX_IN (page scorecard, 2026-11-23) is noindex too.
  const guide = src("app/[region]/guides/[slug]/page.tsx");
  assert.match(guide, /const indexable = detailIndexed\(r\.region\) && guideCopyIndexable\(g, r\.region\)/);
  assert.match(guide, /noindex: !indexable && !home && \(g\.ranked \? "google" : true\)/, "a ranked guide is each country's own list: held back from Google alone (2026-12-23)");
  assert.match(src("app/sitemap.ts"), /detailIndexed\(r\.region\) \? strongSlugs\(r\.market\)/);
});
