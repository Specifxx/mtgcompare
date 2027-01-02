// The minimal look (owner, 2026-11-13: "we're making things too complicated … get rid of the products on the hero … cull the
// features that we show … minimalistic, dynamic, aesthetic and smooth"; DECISIONS.md, "The minimal look"; ported from DexCompare).
// Pinned here: a hero of words, a search and a few ways in (never a product); products straight after it, on one shelf; the reading
// matter folded but in the HTML; one ad block; where pre-orders live now that the "Coming soon" block is gone; motion that is CSS
// only and off for prefers-reduced-motion; and that what a crawler reads did not move.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { findBannedCopy } from "../src/lib/copy-rules";
import { openPreorderGuides } from "../src/lib/preorder-guides";
import { REGIONS } from "../src/lib/regions";
import { Fold, Folds } from "../src/components/Fold";
import { headerNavItems } from "../src/components/Header";
import { Tabs } from "../src/components/Tabs";
import { Hero, HeroPill, WaysIn, riseAt } from "../src/components/home/Hero";
import { jsonLdBlocks, validateJsonLd } from "./helpers/jsonld";

const MOVING = "See what's moving before you buy";

(globalThis as unknown as { React: typeof React }).React = React;

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const css = src("app/globals.css");
const text = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

function render(el: React.ReactElement): string {
  const router = { push() {}, replace() {}, refresh() {}, prefetch() {}, back() {}, forward() {} };
  const err = console.error;
  console.error = () => {};
  try {
    return renderToStaticMarkup(React.createElement(AppRouterContext.Provider, { value: router as never }, el));
  } finally {
    console.error = err;
  }
}

/** The public data files, and a React with cache() (Next's has it; the test's may not: memoising one render is irrelevant). */
function setup() {
  process.env.PUBLIC_DATA_MODE = "files";
  const R = require("react") as { cache?: unknown };
  if (typeof R.cache !== "function") R.cache = (fn: unknown) => fn;
}

async function regionHome(region: "us" | "au"): Promise<string> {
  setup();
  const { default: Page } = await import("../src/app/[region]/page");
  return render(await Page({ params: { region } }));
}

/** Each marker comes after the one before it in a source file. */
function inOrder(file: string, order: string[]) {
  const page = src(file);
  let at = -1;
  for (const k of order) {
    const i = page.indexOf(k, at + 1);
    assert.ok(i > at, `${file}: ${k} comes next`);
    at = i;
  }
  return page;
}

test("the hero: a section of words, a pill, a search and ways in; server markup, no script of its own", () => {
  const html = render(
    React.createElement(
      Hero,
      { hand: null, ways: null, art: ["https://tcgplayer-cdn.tcgplayer.com/product/1_in_400x400.jpg"] } as unknown as React.ComponentProps<typeof Hero>,
      React.createElement(HeroPill, { href: "/us/preorders/nauctis-the-sunken-realm", children: "Nauctis: The Sunken Realm pre-orders" }),
      React.createElement("h1", { className: "hero-h1 rise-solid" }, "Headline"),
      React.createElement(WaysIn, { label: "Popular pages", links: [{ href: "/us/type/play-booster-boxes", label: "Play booster boxes", icon: "box" }, { href: "/us/releases", label: "Pre-orders", icon: "calendar" }] }),
    ),
  );
  assert.match(html, /^<section class="hero hero-full"><div class="show-stage" aria-hidden="true"><img [^>]*alt=""[^>]*class="show-glow"\/>[\s\S]*?<\/div><div class="hero-in">/);
  assert.match(html, /<a class="hero-pill rise" href="\/us\/preorders\/nauctis-the-sunken-realm">/);
  assert.match(html, /<ul class="ways rise" style="--i:4"[^>]*aria-label="Popular pages"|<ul [^>]*aria-label="Popular pages"[^>]*class="ways rise"/);
  assert.match(html, /<li class="flex"><a class="way flex-1" href="\/us\/type\/play-booster-boxes"><span class="way-icon" aria-hidden="true"><svg /);
  assert.equal((html.match(/class="way flex-1"/g) ?? []).length, 2);
  assert.deepEqual(riseAt(3), { "--i": 3 });
  assert.equal(render(React.createElement(HeroPill, null, "United States")), '<p class="hero-pill rise">United States</p>');
  const hero = src("components/home/Hero.tsx");
  assert.doesNotMatch(hero, /^"use client"/, "a server component");
  assert.doesNotMatch(hero, /ProductCard|useEffect|useState/, "never a script");
});

test("Tabs: every panel is in the server HTML (a crawler reads all of them), the first chosen, the rest hidden", () => {
  const html = render(
    React.createElement(Tabs, {
      label: "In stock today",
      tabs: [
        { label: "Play booster boxes", count: 8, panel: React.createElement("a", { href: "/us/p/a" }, "A") },
        { label: "Collector boxes", panel: React.createElement("a", { href: "/us/p/b" }, "B") },
        { label: "Deals", panel: React.createElement("a", { href: "/us/p/c" }, "C") },
      ],
    }),
  );
  assert.match(html, /<div role="tablist" aria-label="In stock today" class="tabs-list">/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 3);
  assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.match(html, /<button type="button" role="tab" id="[^"]+-t0" aria-selected="true" aria-controls="[^"]+-p0" tabindex="0" class="tab">Play booster boxes<span class="tab-count">8<\/span><\/button>/);
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 3);
  assert.equal((html.match(/role="tabpanel"[^>]* hidden=""/g) ?? []).length, 2, "the panels not chosen are hidden, not absent");
  for (const h of ["/us/p/a", "/us/p/b", "/us/p/c"]) assert.match(html, new RegExp(`href="${h}"`), `${h} is in the HTML`);
  assert.equal(render(React.createElement(Tabs, { label: "x", tabs: [] })), "", "no tabs, no markup");
  const tabs = src("components/Tabs.tsx");
  for (const k of ["ArrowRight", "ArrowLeft", '"Home"', '"End"', "aria-controls", "aria-labelledby"]) assert.ok(tabs.includes(k), `the WAI-ARIA tabs pattern: ${k}`);
  assert.doesNotMatch(tabs, /fetch\(|useEffect/, "a change of tab costs no request");
});

test("Fold: reading matter stays in the HTML as a closed <details>, its heading still an <h2> of the page", () => {
  const html = render(React.createElement(Folds, { label: "More", children: React.createElement(Fold, { id: "report-h", title: "Prices this week", "data-market-report": "us", children: React.createElement("p", null, "Words a crawler reads.") }) }));
  assert.match(html, /^<section aria-label="More" class="mt-20 border-t border-line sm:mt-24"><details class="fold" data-fold="report-h" data-market-report="us"><summary><h2 id="report-h">Prices this week<\/h2>/);
  assert.match(html, /<div class="fold-body"><p>Words a crawler reads\.<\/p><\/div><\/details>/);
  assert.doesNotMatch(html, /<details[^>]* open/, "closed until asked for");
  assert.match(render(React.createElement(Fold, { id: "x", title: "T", open: true, children: "y" })), /^<details class="fold" open=""/);
  assert.doesNotMatch(src("components/Fold.tsx"), /^"use client"|useState|onClick/m, "a native <details>: no script");
});

test("the region home in order: hero, its ads, the moving prices, the ad banners, the guides, the shelf, the sets, the weekly email, the folds; nothing the owner cut", () => {
  const page = inOrder("app/[region]/page.tsx", ["<Hero\n", "</Hero>", "<BrowseAds", "<HomeMoving", "<InlineAds", "<HomeGuides", "<Tabs tabs={shelf}", 'title="Latest sets"', "<WeeklyDropsBox", "<Folds", "<MarketReport", "<SetIndex", "</Folds>", "<RecentlyViewed"]);
  const hero = page.slice(page.indexOf("<Hero\n"), page.indexOf("</Hero>"));
  assert.doesNotMatch(hero, /ProductCard|ProductGrid|HeroCards|ComingSoon|EbayStrip|InlineAds/, "its two products for sale are HeroAd's only (owner, 2026-12-28; home-ads.test.ts)");
  assert.match(hero, /<h1 className="hero-h1 hero-h1-long rise-solid">\s*Compare MTG booster box, bundle &amp; Commander deck prices in <span className="text-brand">\{r\.inName\}<\/span>/, "the same headline");
  assert.match(hero, /<SearchBox region=\{r\.region\} size="lg" \/>/);
  // What left the page (each still a page of its own, in the header's menus or the footer): the featured cards in the hero, the type
  // and stat chips, the "Coming soon" and sale cards, the deals rail, both eBay strips, the older-sets rows, the guides list, "How
  // MTG Compare works" and the reviews. The guides came back on 2026-12-20 (owner) as the HomeGuides shelf, under the products.
  assert.doesNotMatch(page, /HeroCards|ComingSoon|SiteReviews|HowItWorks|<EbayStrip|<ProductRail|salesInSeason|CORE_SALES|olderInStock|GuideCard/);
  for (const f of ["components/SideNav.tsx", "components/home/HeroCards.tsx", "components/home/SoftHeroCards.tsx", "components/ComingSoon.tsx", "components/ComingSoonSwitch.tsx", "lib/coming-soon.ts", "lib/coming-soon-data.ts"])
    assert.ok(!existsSync(new URL(`../src/${f}`, import.meta.url)), `${f} is deleted, not hidden`);
  assert.equal((page.match(/<InlineAds/g) ?? []).length, 1, "one ad block");
  // What a crawler is told is the page's own business: untouched by the redesign.
  assert.match(page, /export async function generateMetadata/);
  assert.match(page, /const getOverview = cache\(/);
});

test("the region home as a crawler reads it: one h1, every shelf list and every fold in the HTML, valid JSON-LD, honest copy", async () => {
  for (const region of ["us", "au"] as const) {
    const html = await regionHome(region);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, `${region}: one h1`);
    assert.match(html, /^<div>(<section aria-label="(?:Boxing (?:Day|Week)|After-Christmas) deals"[\s\S]*?<\/section>)?<section class="hero hero-full">/); // the Boxing Day band, 24-31 Dec (owner, 2026-12-25)
    const hero = html.slice(html.indexOf('<section class="hero hero-full"'), html.indexOf("</section>", html.indexOf('<section class="hero hero-full"')));
    // The hand of today's most popular products (owner, 2026-12-25), three to five of them, and never an ad.
    assert.doesNotMatch(hero, /pc-link|data-ad/, `${region}: no ad in the hero`);
    assert.ok((hero.match(new RegExp(`class="show-card" href="/${region}/p/`, "g")) ?? []).length >= 3, `${region}: the hand of products`);
    assert.match(hero, /role="search"/);
    // Cases took "All sets" place (owner, 2026-12-31: the push for US$600+ items); every set is in the header and under "Latest sets".
    for (const k of ["/type/play-booster-boxes", "/type/collector-booster-boxes", "/type/commander-decks", "/type/play-booster-packs", "/deals", "/type/play-booster-box-cases"]) assert.match(hero, new RegExp(`class="way flex-1" href="/${region}${k}"`), `${region}: ${k} is a way in`);
    // The shelf: at least the two product lines, all of their products in the HTML whichever tab is chosen.
    const tabs = [...html.matchAll(/role="tab"[^>]*>([^<]+)/g)].map((m) => m[1]);
    // Boxes and cases first (owner, 2026-12-18), then Most popular (owner, 2026-11-20).
    // The moving prices' boards come first (owner, 2026-12-28; home-moving.test.ts), then the shelf's lists.
    const at = tabs.indexOf("Boxes and cases");
    assert.ok(at >= 2, `${region}: the moving boards lead`);
    assert.deepEqual(tabs.slice(at, at + 4), ["Boxes and cases", "Most popular", "Play booster boxes", "Collector boxes"], region);
    const panels = html.split('role="tabpanel"').slice(1);
    assert.equal(panels.length, tabs.length);
    for (const [i, p] of panels.entries()) {
      // A panel holds no <h2> (its own heading is an sr-only <h3>): the next one ends the last panel.
      const until = p.indexOf("<h2") > 0 ? p.indexOf("<h2") : p.length;
      assert.ok((p.slice(0, until).match(new RegExp(`href="/${region}/p/`, "g")) ?? []).length >= 1, `${region}: the "${tabs[i]}" list is in the HTML`);
    }
    // The outline: the shelf, the sets, then the reading matter (folded), by their own headings.
    const h2 = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]).replace(/&#x27;/g, "'").trim());
    // What the site does, shown while the page scrolls, comes after all of it (owner, 2026-12-29; home-story-place.test.ts).
    assert.deepEqual(h2.slice(0, 7), [MOVING, "Guides & price analysis", "In stock today", "Latest sets", "One search. Every store. Cheapest first.", "More than a list of prices", "Magic sealed prices today: booster boxes, bundles and Commander decks"], region);
    assert.equal(h2.at(-1), `Every set and product type in ${REGIONS[region].inName}`);
    const folds = [...html.matchAll(/<details class="fold" data-fold="([^"]+)"/g)].map((m) => m[1]);
    for (const id of ["report-h", "regions-compared-h", "every-set-h"]) assert.ok(folds.includes(id), `${region}: the ${id} fold`);
    for (const id of folds) assert.ok(["report-h", "cheapest-h", "regions-compared-h", "stock-h", "every-set-h"].includes(id), `${region}: ${id} is a fold we know`);
    assert.doesNotMatch(html, /<details class="fold"[^>]* open/, "folds start closed");
    // Every set page is still linked from the region home (inside the "every set" fold).
    assert.ok((html.match(new RegExp(`href="/${region}/sets/[a-z0-9-]+"`, "g")) ?? []).length >= 20, `${region}: the set index`);
    for (const r of ["au", "us", "uk", "ca", "nz", "eu", "sg"]) assert.match(html, new RegExp(`href="/${r}"`), `${region}: links ${r}`);
    const { docs, errors } = jsonLdBlocks(html);
    assert.deepEqual(errors, []);
    for (const d of docs) assert.deepEqual(validateJsonLd(d), []);
    const types = docs.flatMap((d) => (Array.isArray(d) ? d : [d])).map((d) => (d as { "@type"?: string })["@type"]);
    assert.deepEqual(types, ["BreadcrumbList"], `${region}: the JSON-LD the page had before, no more and no less`);
    // The moving section is built from the daily price history, so it may say what the history backs (copy-rules.ts); the rest may not.
    const moving = /<section[^>]*data-home-moving[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    assert.ok(moving, `${region}: the moving section is in the HTML`);
    assert.equal(findBannedCopy(text(moving), { history: true }), null, `${region}: what is moving`);
    const rest = html.replace(moving, " ");
    assert.equal(findBannedCopy(text(rest)), null, `${region}: "${findBannedCopy(text(rest))}"`);
    // Ads: none in the server HTML (the one block is drawn in the browser into a box of its height), never in the hero or the header.
    assert.doesNotMatch(html, /data-ad="listings|ebay\.[a-z.]+\//i, `${region}: no eBay unit in the server HTML`);
  }
});

test("pre-orders without the Coming soon block: a tile of the landing page's hero, the region home's pill and tab, the Deals menu", async () => {
  // The owner asked for the landing page's "Coming soon" block to be short, not unreachable (DECISIONS.md, 2026-11-13). The block
  // left both home pages with the minimal look; these are the places a pre-order is one tap away now.
  setup();
  const { default: Landing } = await import("../src/app/(site)/page");
  const landing = render(await Landing());
  const heroAt = landing.indexOf('<section class="hero hero-full"');
  const hero = landing.slice(heroAt, landing.indexOf("</section>", heroAt));
  assert.match(hero, /<a class="way flex-1" href="\/us\/releases"><span class="way-icon" aria-hidden="true"><svg [^>]*>.*?<\/svg><\/span><span class="min-w-0">Pre-orders<\/span><\/a>/, "the hero's sixth tile");
  assert.equal((hero.match(/class="way flex-1"/g) ?? []).length, 6, "six ways in");
  assert.doesNotMatch(hero, /pc-link|data-ad/, "no ad in the landing page's hero");
  // The header's Sets menu (the Deals menu's until the owner's 2026-11-23 UX review), on every page: each open pre-order hub,
  // then the release calendar.
  const open = openPreorderGuides();
  const coming = headerNavItems("us").find((n) => n.label === "Sets")?.menu?.find((c) => c.title === "Coming soon");
  assert.ok(coming, "the Sets menu's Coming soon column");
  assert.deepEqual(
    coming!.links.map((l) => l.href),
    [...open.map(({ set }) => `/us/preorders/${set.slug}`), "/us/releases"],
  );
  // A region home: the hero's one pill while a hub is open, and the shelf's Pre-orders tab while a store has one listed.
  const home = await regionHome("us");
  const homeHero = home.slice(home.indexOf('<section class="hero hero-full"'), home.indexOf("</section>", home.indexOf('<section class="hero hero-full"')));
  if (open[0]) assert.match(homeHero, new RegExp(`<a class="hero-pill rise" href="/us/preorders/${open[0].set.slug}">`), "the pill goes to the soonest set's hub");
  else assert.doesNotMatch(homeHero, /hero-pill/, "no pill without an open hub");
  assert.equal((homeHero.match(/hero-pill rise/g) ?? []).length, open[0] ? 1 : 0, "one pill at most");
  const tabs = [...home.matchAll(/role="tab"[^>]*>([^<]+)/g)].map((m) => m[1]);
  if (tabs.includes("Pre-orders")) {
    const panel = home.split('role="tabpanel"')[tabs.indexOf("Pre-orders") + 1];
    assert.match(panel.slice(0, panel.indexOf("<h2")), new RegExp(open[0] ? `href="/us/preorders/${open[0].set.slug}"` : 'href="/us/releases"'), "the tab's own way to all of them");
  }
});

test("type and set pages: the products first, the reading matter under them", async () => {
  // A type page: the headline, one line of facts, the grid; the intro and the facts are a fold at the end of the page.
  const type = inOrder("app/[region]/type/[type]/page.tsx", ["<h1 ", '<Section id="in-stock"', "<ProductGrid products={open}", "<Folds label={`About ${t.plural}`}>", '<Fold id="about-h"', "{TYPE_ABOUT[t.slug]}", "jsonLd(ld)"]);
  assert.match(type, /<h1 className="[^"]*">\s*\{name\} in \{r\.inName\}\s*<\/h1>/, "the same headline");
  assert.equal(type.split("{TYPE_ABOUT[t.slug]}").length - 1, 1, "the intro is on the page once");
  assert.doesNotMatch(type, /line-clamp-2 leading-7|More about \{t\.plural\}|Less about \{t\.plural\}/, "no clamped intro above the grid");
  // A set page: the header on the page's own ground, the products, then the price per pack, and About; the ad strip is under the title since 2026-12-30.
  const set = inOrder("app/[region]/sets/[set]/page.tsx", ["<Breadcrumbs", '<section aria-labelledby="set-title">', '<h1 id="set-title"', "<TitleAds", '<Section id="products"', '<Section id="per-pack"', 'aria-labelledby="about-set"', "<p>{setDescription(s, r, products)}</p>", "jsonLd(ld)"]);
  assert.equal((set.match(/<TitleAds|<InlineAds/g) ?? []).length, 1, "one ad block, under the title (owner, 2026-12-30)");
  // As a crawler reads a type page: one h1, the products before the fold, the fold closed with its words in the HTML.
  setup();
  const { default: TypePage } = await import("../src/app/[region]/type/[type]/page");
  const html = render(await TypePage({ params: { region: "us", type: "play-booster-boxes" } } as never));
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
  const fold = html.indexOf('<details class="fold" data-fold="about-h">');
  assert.ok(fold > 0, "the About fold");
  assert.ok(html.indexOf('href="/us/p/') > 0 && html.indexOf('href="/us/p/') < fold, "products before the reading matter");
  assert.match(html.slice(fold), /^<details class="fold" data-fold="about-h"><summary><h2 id="about-h">About Play Booster Boxes<\/h2>/);
  assert.match(html.slice(fold), /<dt class="text-muted">Booster packs inside<\/dt>/);
  assert.doesNotMatch(html, /<details class="fold"[^>]* open/, "closed until asked for");
});

test("motion is CSS only: transforms and opacity, off for prefers-reduced-motion, and the headline is never hidden", () => {
  const motion = css.slice(css.indexOf("/* Motion."));
  assert.ok(motion.length > 0);
  // Everything that moves by itself sits inside the no-preference query (screen only: a printed page shows everything).
  const block = motion.slice(motion.indexOf("@media screen and (prefers-reduced-motion: no-preference)"), motion.indexOf("@keyframes rise "));
  for (const k of [".rise {", ".rise-solid {", ".reveal {"]) assert.ok(block.includes(k), `${k} only without a reduced-motion preference`);
  assert.doesNotMatch(css.replace(block, ""), /^\s*\.(rise|rise-solid|reveal) \{[^}]*animation:/m, "no entrance animation outside that query");
  // The headline moves 10px but keeps its opacity: the largest paint is not held back.
  assert.match(motion, /@keyframes rise-solid \{\s*from \{\s*transform: translateY\(10px\);\s*\}\s*\}/);
  // Scroll reveals only where the browser ties them to the scroll position itself; elsewhere the content is simply there.
  assert.match(motion, /@supports \(animation-timeline: view\(\)\) \{\s*\.reveal \{/);
  for (const k of ["rise", "rise-solid", "reveal"]) {
    const kf = new RegExp(`@keyframes ${k} \\{([\\s\\S]*?)\\n\\}`).exec(motion)?.[1] ?? "";
    assert.ok(kf.length > 0, k);
    assert.doesNotMatch(kf, /\b(width|height|margin|padding|top|left|right|bottom|font-size)\s*:/, `${k} moves nothing in the layout`);
  }
  assert.match(motion, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.tab-panel,[\s\S]*?animation: none;[\s\S]*?transition: none;[\s\S]*?transform: none;/);
  // No animation library, no scroll listener, no observer for looks.
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { dependencies?: Record<string, string> };
  for (const d of ["framer-motion", "motion", "gsap", "aos", "lottie-web", "animejs"]) assert.ok(!(d in (pkg.dependencies ?? {})), `${d} is not a dependency`);
  for (const f of ["components/home/Hero.tsx", "components/Fold.tsx", "components/Tabs.tsx", "components/home/SoftWaysIn.tsx"]) assert.doesNotMatch(src(f), /IntersectionObserver|addEventListener\("scroll"|requestAnimationFrame/, f);
});

test("the phone layout: a sideways scroller is the containing block of what it holds, so nothing in it widens the page", () => {
  // Every region page was wider than a phone's screen once its ad block's tiles loaded (962px on a 390px phone; a product page
  // 658px from its first paint): a visually hidden label (.sr-only is position: absolute) inside a sideways scroller that is not
  // positioned is laid out against the page, as far right as the scroller's content runs. Measured 2026-11-13; DECISIONS.md.
  assert.match(css, /:where\(\.scroller, \.overflow-x-auto, \.overflow-x-scroll\) \{\s*position: relative;\s*\}/);
});

test("the shelf has a Booster packs tab, per pack, and the rail takes turns across pack kinds (owner, 2026-11-17)", () => {
  const page = src("app/[region]/page.tsx");
  assert.match(page, /label: "Booster packs"/);
  assert.match(page, /href=\{`\/\$\{r\.region\}\/type\/play-booster-packs`\}/);
  const data = src("lib/data.ts");
  for (const t of ["Play Booster Pack", "Collector Booster Pack", "Set Booster Pack", "Draft Booster Pack"]) assert.ok(data.includes(`inStockOfType("${t}")`), t);
});
