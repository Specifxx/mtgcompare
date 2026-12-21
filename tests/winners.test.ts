// Winners & losers (owner, 2026-12-19; lib/winners.ts): today's movers box and the weekly named post, from the price history only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import type { PriceHistory } from "../src/lib/price-history";
import { dayOfIso, edition, editionDays, editionHeld, editionIndexable, editionName, editionPath, isEditionDay, latestEdition, movesBetween, todaysMovers } from "../src/lib/winners";

(globalThis as unknown as { React: typeof React }).React = React;

const THU = dayOfIso("2026-12-17")!; // a Thursday
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

function hist(series: Record<string, [number, number | null, number][]>, since = THU - 20, through = THU + 1): PriceHistory {
  return { v: 1, since, through, series: { US: series } } as PriceHistory;
}

test("edition days are Thursdays, newest first, both ends held", () => {
  assert.equal(isEditionDay(THU), true);
  assert.equal(isEditionDay(THU + 1), false);
  assert.equal(dayOfIso("2026-02-30"), null);
  assert.equal(dayOfIso("17-12-2026"), null);
  const h = hist({}, THU - 15, THU + 2);
  assert.deepEqual(editionDays(h), [THU, THU - 7]);
  assert.equal(latestEdition(h), THU);
  assert.equal(editionHeld(h, THU - 14), false, "its day a week before is before the history");
  assert.equal(editionHeld(h, THU + 7), false, "not yet happened");
  assert.equal(latestEdition(null), null);
  assert.equal(editionName(THU), "Week to 17 Dec 2026");
  assert.equal(editionPath("us", THU), "/us/winners-losers/2026-12-17");
});

test("a move needs 2+ stores both days, 5%+, 3.00+, and at most 50%", () => {
  const h = hist({
    up: [[THU - 7, 10000, 3], [THU, 12000, 4]], // +20%
    down: [[THU - 7, 10000, 2], [THU, 8000, 2]], // −20%
    tiny: [[THU - 7, 1000, 5], [THU, 1100, 5]], // +10% but 1.00
    lone: [[THU - 7, 10000, 1], [THU, 15000, 3]], // one store a week ago
    wild: [[THU - 7, 10000, 3], [THU, 25000, 3]], // +150%, a misfile
    flat: [[THU - 7, 10000, 3], [THU, 10200, 3]], // +2%
    gone: [[THU - 7, 10000, 3], [THU, null, 0]],
  });
  const e = edition(h, "US", THU);
  assert.deepEqual(e.winners.map((m) => m.slug), ["up"]);
  assert.deepEqual(e.losers.map((m) => m.slug), ["down"]);
  assert.equal(e.winners[0].pct, 20);
  assert.equal(e.losers[0].pct, -20);
  assert.equal(e.compared, 5, "lone and gone are not in the pool");
  assert.equal(editionIndexable(e), false);
});

test("a past edition does not change when later days are added", () => {
  const a = hist({ p: [[THU - 7, 10000, 3], [THU, 12000, 3]] });
  const b = hist({ p: [[THU - 7, 10000, 3], [THU, 12000, 3], [THU + 3, 5000, 3]] }, THU - 20, THU + 6);
  assert.deepEqual(edition(a, "US", THU), edition(b, "US", THU));
});

test("today's box: day over day, else the week, else nothing", () => {
  const day = hist({ a: [[THU - 7, 10000, 3], [THU + 1, 11000, 3]], b: [[THU - 7, 10000, 3], [THU, 10000, 3], [THU + 1, 9000, 3]] });
  assert.equal(todaysMovers(day, "US").span, "day");
  const quiet = hist({ a: [[THU - 7, 10000, 3], [THU - 3, 12000, 3]] });
  const q = todaysMovers(quiet, "US");
  assert.equal(q.span, "week");
  assert.deepEqual(q.winners.map((m) => m.slug), ["a"]);
  assert.equal(todaysMovers(hist({}), "US").span, "none");
  assert.equal(todaysMovers(null, "US").span, "none");
});

test("movesBetween refuses days outside the history", () => {
  const h = hist({ p: [[THU - 7, 10000, 3], [THU, 12000, 3]] });
  assert.equal(movesBetween(h, "US", THU + 9, THU).winners.length, 0);
  assert.equal(movesBetween(h, "US", THU, THU - 40).winners.length, 0);
});

test("pages: force-dynamic, no ISR, non-Thursday 404, only the default region's weeks are indexable", () => {
  const page = src("app/[region]/winners-losers/[week]/page.tsx");
  const index = src("app/[region]/winners-losers/page.tsx");
  for (const s of [page, index]) {
    assert.match(s, /export const dynamic = "force-dynamic"/);
    assert.doesNotMatch(s, /revalidate|generateStaticParams/);
  }
  assert.match(page, /isEditionDay\(day\)\) notFound\(\)/);
  assert.match(page, /noindex: !\(r\.region === X_DEFAULT_REGION && data\.held && data\.indexable\)/);
  // a real product photo as the link preview (guide-thumbnail rule, 2026-12-18)
  assert.match(page, /image: lead \? `\/og\/p\/\$\{r\.region\}\/\$\{lead\.card\.slug\}`/);
  assert.match(src("app/[region]/page.tsx"), /<MoversBox data=\{movers\}/);
});

test("the week's page, its index and the home box render from data/public with valid JSON-LD and copy the data backs", async () => {
  process.env.PUBLIC_DATA_MODE = "files";
  const R = require("react") as { cache?: unknown };
  if (typeof R.cache !== "function") R.cache = (fn: unknown) => fn;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { findBannedCopy } = await import("../src/lib/copy-rules");
  const { jsonLdBlocks, validateJsonLd } = await import("./helpers/jsonld");
  const h = JSON.parse(readFileSync("data/public/price-history.json", "utf8")) as PriceHistory;
  const week = latestEdition(h);
  if (week == null) return;
  const iso = new Date(week * 86_400_000).toISOString().slice(0, 10);
  const page = await import("../src/app/[region]/winners-losers/[week]/page");
  const html = renderToStaticMarkup(await page.default({ params: { region: "us", week: iso } }));
  assert.match(html, /MTG sealed winners &amp; losers: week to/);
  const { docs, errors } = jsonLdBlocks(html);
  assert.deepEqual(errors, []);
  for (const d of docs) assert.deepEqual(validateJsonLd(d), []);
  assert.equal(findBannedCopy(html.replace(/<[^>]+>/g, " ")), null);
  const index = await import("../src/app/[region]/winners-losers/page");
  const ih = renderToStaticMarkup(await index.default({ params: { region: "us" } }));
  assert.ok(ih.includes(`/us/winners-losers/${iso}`));
});
