// The release timeline and the market page (owner, 2027-01-02: "product releases, like a timeline ... market intelligence").
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { findBannedCopy } from "../src/lib/copy-rules";
import { weekChange, weekTally } from "../src/lib/market-board";
import type { PriceHistory } from "../src/lib/price-history";
import { daysUntil, timelineMonths } from "../src/lib/release-timeline";
import { SETS } from "../src/lib/sets";

const text = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
(globalThis as unknown as { React: typeof React }).React = React;
const R = createRequire(import.meta.url)("react") as { cache?: unknown };
if (typeof R.cache !== "function") R.cache = (fn: unknown) => fn;

test("the timeline keeps every set, soonest first, under its month", () => {
  const sets = SETS.filter((s) => s.releaseDate > "2026-10-01");
  const months = timelineMonths(sets);
  const flat = months.flatMap((m) => m.sets.map((s) => s.releaseDate));
  assert.equal(flat.length, sets.length, "nothing lost");
  assert.deepEqual(flat, [...flat].sort());
  assert.equal(new Set(months.map((m) => m.id)).size, months.length, "one anchor a month");
  for (const m of months) assert.match(m.id, /^[a-z]+-20\d\d$/);
  assert.equal(daysUntil("2027-02-06", "2027-01-02"), 35);
  assert.equal(daysUntil("2026-12-01", "2027-01-02"), 0);
});

const h = (us: PriceHistory["series"][string]): PriceHistory => ({ v: 1, since: 0, through: 20, series: { US: us } });

test("a week's change reads the shops' price today against seven days ago, and the tally needs two shops on both days", () => {
  const x = h({ cheap: [[0, 10000, 3], [18, 9000, 4]], dear: [[0, 10000, 2], [15, 12000, 2]], same: [[0, 5000, 5]], one: [[0, 10000, 1], [18, 5000, 1]], gone: [[0, 10000, 3], [19, null, 0]], fresh: [[19, 7000, 3]] });
  assert.deepEqual(weekChange(x, "US", "cheap"), { cents: 9000, stores: 4, pct: -10 });
  assert.deepEqual(weekChange(x, "US", "fresh"), { cents: 7000, stores: 3, pct: null });
  assert.equal(weekChange(x, "US", "gone"), null);
  assert.equal(weekChange(null, "US", "cheap"), null);
  assert.deepEqual(weekTally(x, "US"), { compared: 3, cheaper: 1, dearer: 1, level: 1 });
  assert.equal(weekTally(x, "UK"), null);
  assert.equal(weekTally({ ...x, since: 16 }, "US"), null, "no week of history, no tally");
});

test("both pages render from data/public in the US and the UK, in words we allow", async () => {
  process.env.PUBLIC_DATA_MODE = "files";
  const load = async (p: string) => ((await import(`../src/app/[region]/${p}/page`)) as { default: (a: { params: { region: string } }) => Promise<React.ReactElement> }).default;
  const [market, releases] = [await load("market"), await load("releases")];
  for (const region of ["us", "uk"]) {
    const m = renderToStaticMarkup(await market({ params: { region } }));
    assert.equal(findBannedCopy(text(m), { history: true }), null, `market/${region}`);
    assert.doesNotMatch(text(m), /investment|will rise|guaranteed|forecast/i);
    assert.match(m, /id="sets"/);
    assert.ok(m.indexOf("</h1>") < m.indexOf("data-answer"), "the answer follows the heading");
    const t = renderToStaticMarkup(await releases({ params: { region } }));
    for (const a of t.matchAll(/href="#([a-z0-9-]+)"/g)) assert.ok(t.includes(`id="${a[1]}"`), `#${a[1]} exists`);
  }
});
