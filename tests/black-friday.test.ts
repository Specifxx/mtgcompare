// The Black Friday page (lib/black-friday.ts, src/app/[region]/black-friday): the right dates, honest words, real data only, in the
// nav while in season and in the sitemap always.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { findBannedCopy } from "../src/lib/copy-rules";
import { bfCopy, blackFriday, cyberMonday, inSeason, seasonYear } from "../src/lib/black-friday";
import { headerNavItems, HEADER_NAV } from "../src/components/Header";
import { dealsMenuColumns } from "../src/components/ShopMenu";
import { REGION_LIST, REGIONS } from "../src/lib/regions";

(globalThis as unknown as { React: typeof React }).React = React;

test("dates: Black Friday is the day after the fourth Thursday of November; Cyber Monday three days later", () => {
  assert.equal(blackFriday(2026), "2026-11-27");
  assert.equal(cyberMonday(2026), "2026-11-30");
  assert.equal(blackFriday(2025), "2025-11-28");
  assert.equal(blackFriday(2027), "2027-11-26");
  assert.equal(seasonYear("2026-10-22"), 2026);
  assert.equal(seasonYear("2026-12-20"), 2027);
  assert.equal(inSeason("2026-10-22"), false);
  assert.equal(inSeason("2026-11-02"), true);
  assert.equal(inSeason("2026-12-20"), false);
  assert.equal(inSeason("2026-07-01"), false);
});

test("in season the two sale pages lead the Deals menu; the header's row stays four sections all year", () => {
  // Black Friday was an entry of its own in the row (after Deals) until 2026-11-13: the row had outgrown the page's column. Both
  // sale pages were in the sidebar, which is gone, so the menu carries both: every page, the region-less ones included, still
  // links them. The strip under the header (HolidayStrip) and the footer link them on every region page too.
  const first = (today: string) => dealsMenuColumns("us", today)[0].links.map((l) => l.label);
  // One seasonal entry, starred (owner's UX review, 2026-11-23, P2 16); the strip and the footer still link both sale pages.
  assert.deepEqual(first("2026-11-10").slice(0, 2), ["★ Black Friday", "Today's deals"]);
  assert.equal(dealsMenuColumns("us", "2026-11-10")[0].links[0].href, "/us/black-friday");
  assert.ok(dealsMenuColumns("us", "2026-11-10")[0].links.length <= 5);
  assert.deepEqual(first("2026-11-29").slice(0, 2), ["★ Cyber Monday", "Today's deals"], "Cyber Monday's leads from the Sunday after Black Friday");
  assert.equal(dealsMenuColumns("au", "2026-11-29")[0].links[0].href, "/au/cyber-monday");
  assert.equal(first("2026-07-01")[0], "Today's deals", "out of season: no sale link");
  assert.equal(first("2026-10-22")[0], "Today's deals", "the season starts on 1 November");
  for (const today of ["2026-11-10", "2026-11-29", "2026-07-01"]) {
    assert.deepEqual(headerNavItems("us", today).map((n) => n.label), HEADER_NAV.map((n) => n.label), today);
  }
  assert.deepEqual(HEADER_NAV.map((n) => n.label), ["Deals", "All sealed", "Sets", "Guides"]);
  // the sale pages light "Deals" in the row
  const deals = headerNavItems("us", "2026-11-13")[0];
  assert.ok(deals.also?.includes("/us/black-friday") && deals.also?.includes("/us/cyber-monday"));
});

test("the copy never claims a sale, a former price or urgency", () => {
  for (const r of REGION_LIST) {
    const t = `${bfCopy.title(r, 2026)} ${bfCopy.h1(r)} ${bfCopy.description(r, 12, 31)} ${bfCopy.description(r, 0, null)}`;
    assert.equal(findBannedCopy(t), null, t);
    assert.doesNotMatch(t, /ends|hurry|only \d|countdown|was /i);
  }
});

test("the page renders from real data: parseable JSON-LD, no banned copy, the region's own currency", async () => {
  process.env.PUBLIC_DATA_MODE = "files";
  const R = require("react") as { cache?: unknown };
  if (typeof R.cache !== "function") R.cache = (fn: unknown) => fn;
  const { default: Page } = await import("../src/app/[region]/black-friday/page");
  for (const region of ["au", "us"] as const) {
    const html = renderToStaticMarkup(await Page({ params: { region } }));
    const text = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'");
    assert.equal(findBannedCopy(text, { history: true }), null, `${region}: "${findBannedCopy(text, { history: true })}"`);
    assert.match(text, /Black Friday is \d{1,2} November \d{4}|Black Friday weekend|Black Friday \d{4} was/);
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => JSON.parse(m[1]));
    if (region === "au") assert.match(text, /A\$/);
    assert.match(html, new RegExp(`href="/${region}/cheapest-packs"`));
  }
  assert.ok(REGIONS.au);
});

test("the page opens with two deals of its own list, in stock, at the list's price and discount, inside the first 200 characters", async () => {
  const { default: Page } = await import("../src/app/[region]/black-friday/page");
  const { saleDealRows } = await import("../src/lib/sale-deals-data");
  const { money } = await import("../src/lib/format");
  for (const r of [REGIONS.us, REGIONS.uk]) {
    const html = renderToStaticMarkup(await Page({ params: { region: r.region } }));
    const [, h1, first] = html.match(/<h1[^>]*>([\s\S]*?)<\/h1><p[^>]*data-answer=""[^>]*>([\s\S]*?)<\/p>/) ?? [];
    if (!first) continue; // a day with no deal under the store median says nothing
    const text = `${h1} ${first}`.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
    assert.match(text.slice(0, 200), / on \d{1,2} \w{3} \d{4}: .+ [$£][\d,.]+ \(\d+% under the store median/);
    const rows = await saleDealRows(r, new Date().toISOString().slice(0, 10));
    const said = rows.filter((x) => x.median && !x.preorder && text.includes(`${x.name} ${money(x.priceCents, r.market)} (${x.median.pct}% under`));
    assert.ok(said.length >= 1 && said.length <= 2, `${r.region}: ${text.slice(0, 260)}`);
  }
});


test("the strip shows Black Friday from 1 November, then Cyber Monday, then nothing", async () => {
  const { saleStrip } = await import("../src/lib/black-friday");
  assert.equal(saleStrip("2026-10-31"), null);
  assert.equal(saleStrip("2026-11-01")?.key, "blackFriday");
  assert.equal(saleStrip("2026-11-28")?.key, "blackFriday");
  assert.equal(saleStrip("2026-11-29")?.key, "cyberMonday");
  assert.equal(saleStrip("2026-12-01")?.key, "cyberMonday");
  assert.equal(saleStrip("2026-12-02"), null);
});
