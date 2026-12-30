import { test } from "node:test";
import assert from "node:assert/strict";
import { findBannedCopy } from "../src/lib/copy-rules";
import { buildPriceReport, changeWords, duringBlackFriday, median, monthOf, reportCsv, typicalOver, type ReportProduct } from "../src/lib/price-report";
import { expandPoints } from "../src/lib/price-history-days";
import { HISTORY_VERSION, isoOfDay, type PriceHistory } from "../src/lib/price-history";
import { SETS } from "../src/lib/sets";

const T = Math.floor(Date.parse("2026-12-27T00:00:00Z") / 86_400_000);
const code = (slug: string) => SETS.find((s) => s.slug === slug)!.code;
const p = (slug: string, set: string, productType = "Play Booster Box"): ReportProduct => ({ slug, name: slug.toUpperCase(), productType, setCode: code(set) });
const h = (us: Record<string, [number, number | null, number][]>): PriceHistory => ({ v: HISTORY_VERSION, since: T - 73, through: T, series: { US: us } }) as PriceHistory;

test("a typical price is the middle of seven days, and one odd day does not move it", () => {
  const days = expandPoints([[T - 20, 10000, 5], [T - 2, 4000, 5], [T - 1, 10000, 5]], T, 90);
  assert.equal(typicalOver(days, T), 10000);
  assert.equal(typicalOver(expandPoints([[T - 2, 10000, 5]], T, 90), T), null, "three days are not enough");
  assert.equal(typicalOver(expandPoints([[T - 20, 10000, 1]], T, 90), T), null, "one seller is not a market");
  assert.equal(median([1, 3]), 2);
  assert.equal(median([]), null);
});

test("each figure is now against 30 and 60 days before; what we lack is empty, not guessed", () => {
  const r = buildPriceReport(h({ up: [[T - 73, 10000, 9], [T - 20, 12000, 9]], down: [[T - 40, 20000, 9], [T - 20, 15000, 9]], old: [[T - 73, 5000, 9]], tin: [[T - 73, 5000, 9]] }), [
    p("up", "secrets-of-strixhaven"),
    p("down", "marvel-super-heroes"),
    p("old", "dominaria-united"),
    p("tin", "marvel-super-heroes", "Scene Box"),
  ]);
  assert.deepEqual(r.groups.map((g) => g.key), ["boxes"]);
  assert.deepEqual(r.groups[0].rows.map((x) => [x.slug, x.now, x.ago30, x.pct30, x.ago60, x.pct60]), [["up", 12000, 10000, 20, 10000, 20], ["down", 15000, 20000, -25, null, null]]);
  assert.equal(r.groups[0].compared, 2);
  assert.equal(r.through, "2026-12-27");
});

test("a pre-order is shown apart and is in no average; a set released inside the history gets release week against now", () => {
  const r = buildPriceReport(h({ pre: [[T - 73, 10000, 9]], dr: [[T - 73, 20000, 9], [T - 30, 15000, 9]] }), [p("pre", "nauctis-the-sunken-realm"), p("dr", "star-trek")]);
  assert.deepEqual(r.preorders.map((x) => x.slug), ["pre"]);
  assert.deepEqual(r.groups.flatMap((g) => g.rows.map((x) => x.slug)), ["dr"]);
  assert.deepEqual(r.launches.map((x) => [x.slug, x.launch, x.now, x.pct]), [["dr", 20000, 15000, -25]]);
});

test("the file: one line a product, dollars, empty where we have no figure, names quoted", () => {
  const r = buildPriceReport(h({ dr: [[T - 10, 15050, 9]] }), [{ ...p("dr", "star-trek"), name: 'Box, "36"' }]);
  const [head, line] = reportCsv(r, "https://x.test").split("\n");
  assert.equal(head.split(",").length, 12);
  assert.equal(line, `"Box, ""36""",Play Booster Box,Star Trek,2026-11-13,150.50,,,,,9,2026-12-27,https://x.test/us/p/dr`);
});

test("words", () => {
  assert.equal(changeWords(7), "up 7%");
  assert.equal(changeWords(-15), "down 15%");
  assert.equal(changeWords(0), "level");
  assert.equal(monthOf(isoOfDay(T)), "December 2026");
  for (const w of [changeWords(-15), changeWords(7)]) assert.equal(findBannedCopy(w), null);
});

test("the page says so when its earlier prices are Black Friday week's", () => {
  assert.equal(duringBlackFriday("2026-12-27"), true, "21 to 27 November 2026; Black Friday was the 27th");
  assert.equal(duringBlackFriday("2027-01-05"), true, "the window still holds Cyber Monday");
  assert.equal(duringBlackFriday("2027-01-07"), false);
  assert.equal(duringBlackFriday("2026-12-22"), false);
  assert.equal(duringBlackFriday("2027-12-26"), true, "Black Friday 2027 is 26 November");
});

test("/price-report is a page: kept by the CDN, in the sitemap, the footer and llms.txt", async () => {
  const { readFileSync } = await import("node:fs");
  const { staticSitemap } = await import("../src/lib/sitemap");
  const { footerColumns } = await import("../src/components/Footer");
  assert.ok(staticSitemap({}).some((u) => u.url.endsWith("/price-report")));
  assert.ok(footerColumns("us").some((c) => c.links.some((l) => l.href === "/price-report")));
  assert.match(readFileSync("next.config.js", "utf8"), /"\/price-report", "\/price-report\.csv"/);
  assert.match(readFileSync("src/app/llms.txt/route.ts", "utf8"), /price-report\.csv/);
});

test("the report is made of independent shops' prices alone: the file is free to take", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("src/lib/price-report.ts", "utf8");
  assert.match(src, /readStoreHistory\(\)/);
  assert.doesNotMatch(src, /readPriceHistory/);
});
