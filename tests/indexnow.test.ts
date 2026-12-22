import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_INDEXNOW_KEY, INDEXNOW_BATCH, INDEXNOW_REFRESH_MAX, INDEXNOW_REWORDED, INDEXNOW_RUN_MAX, indexNowKey, isIndexNowKey, nextState, openProductPages, pickPages, pingPages,
  sitemapUrls, submissionPlan, type PingPage,
} from "../src/lib/indexnow";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the key: IndexNow's format, INDEXNOW_KEY overrides the default, a malformed one never ships", () => {
  assert.ok(isIndexNowKey(DEFAULT_INDEXNOW_KEY));
  assert.equal(indexNowKey({}), DEFAULT_INDEXNOW_KEY);
  assert.equal(indexNowKey({ INDEXNOW_KEY: " 0123456789abcdef " }), "0123456789abcdef");
  assert.equal(indexNowKey({ INDEXNOW_KEY: "has spaces in it" }), DEFAULT_INDEXNOW_KEY);
  assert.equal(indexNowKey({ INDEXNOW_KEY: "short" }), DEFAULT_INDEXNOW_KEY);
  assert.equal(isIndexNowKey("<!DOCTYPE html>"), false, "a 404 page is not a key");
});

test("the sitemap index is followed to its pages, never submitting the child sitemaps themselves", async () => {
  const fx: Record<string, string> = {
    "https://mtgcompare.app/sitemap.xml":
      '<sitemapindex><sitemap><loc>https://mtgcompare.app/sitemap/0.xml</loc></sitemap><sitemap><loc>https://mtgcompare.app/sitemap/1.xml</loc></sitemap></sitemapindex>',
    "https://mtgcompare.app/sitemap/0.xml": "<urlset><url><loc>https://mtgcompare.app</loc></url><url><loc>https://mtgcompare.app/au</loc></url></urlset>",
    "https://mtgcompare.app/sitemap/1.xml":
      "<urlset><url><loc>https://mtgcompare.app/au/p/delta-reign-booster-box</loc></url><url><loc>https://mtgcompare.app/au?a=1&amp;b=2</loc></url><url><loc>https://mtgcompare.app/au</loc></url></urlset>",
  };
  const urls = await sitemapUrls("https://mtgcompare.app/sitemap.xml", async (u) => fx[u] ?? "", 0);
  assert.deepEqual(urls, ["https://mtgcompare.app", "https://mtgcompare.app/au", "https://mtgcompare.app/au/p/delta-reign-booster-box", "https://mtgcompare.app/au?a=1&b=2"]);
  assert.ok(!urls.some((u) => u.endsWith(".xml")));
  assert.deepEqual(await sitemapUrls("https://x.test/s.xml", async () => "<urlset><url><loc>https://x.test/a</loc></url></urlset>", 0), ["https://x.test/a"], "a plain urlset");
});

test("the request names the host of the sitemap's own URLs (the apex), and leaves any other host out", () => {
  const plan = submissionPlan(["https://mtgcompare.app", "https://mtgcompare.app/au/sealed", "https://www.mtgcompare.app/old"]);
  assert.ok(plan);
  assert.equal(plan.host, "mtgcompare.app");
  assert.equal(plan.keyLocation, "https://mtgcompare.app/indexnow.txt");
  assert.deepEqual(plan.urls, ["https://mtgcompare.app", "https://mtgcompare.app/au/sealed"]);
  assert.equal(plan.dropped, 1, "a URL on another host would make IndexNow refuse the batch (422): it is left out");
  assert.equal(submissionPlan([]), null);
});

test("the job fails loudly: a refused batch, no key file, an empty sitemap; daily after the evening import", () => {
  const s = read("scripts/indexnow-submit.ts");
  assert.match(s, /host: plan\.host, key, keyLocation: plan\.keyLocation/);
  assert.match(s, /if \(sent < pick\.length\) \{[\s\S]*?process\.exitCode = 1/);
  assert.match(s, /does not serve a key[\s\S]*?process\.exitCode = 1/);
  assert.match(s, /listed no page URLs[\s\S]*?process\.exitCode = 1/);
  assert.match(s, /SiteVerificationNotCompleted/, "a new host's first answer is retried, not a failure on the spot");
  const wf = readFileSync(new URL("../.github/workflows/indexnow-submit.yml", import.meta.url), "utf8");
  assert.match(wf, /cron: "37 22 \* \* \*"/, "after the 20:47 UTC import");
  assert.doesNotMatch(wf, /working-directory:|apps\//, "the app is the repo root: no apps/ prefix");
  assert.doesNotMatch(wf, /HOST = "/, "the host comes from the sitemap's own URLs, never hard-coded");
});

test("the key file route reads no data and is built once per deploy", () => {
  const route = read("src/app/indexnow.txt/route.ts");
  assert.match(route, /export const dynamic = "force-static"/);
  assert.match(route, /indexNowKey\(\)/);
  assert.doesNotMatch(route, /@\/lib\/(db|data)/);
});

test("IndexNow sends small batches: what is new, reworded or repriced first, then the hubs about weekly (Bing, 2026-11-08)", () => {
  assert.ok(INDEXNOW_BATCH <= 100 && INDEXNOW_RUN_MAX <= 1000);
  const today = "2027-01-20";
  const hubs = ["a", "b", "c", "d"].map((x) => ({ url: `https://mtgcompare.app/${x}` }));
  const urls = (list: PingPage[]) => list.map((p) => p.url.slice(-1)).join("");
  assert.equal(urls(pickPages(hubs, {}, today, 2)), "ab", "nothing sent yet: list order, capped");
  const sent = { "https://mtgcompare.app/a": today, "https://mtgcompare.app/b": "2027-01-02", "https://mtgcompare.app/c": "2026-12-28", "https://mtgcompare.app/gone": "2026-12-25" };
  assert.equal(urls(pickPages(hubs, sent, today)), "dcb", "new first, then the longest-unsent; today's never again");
  assert.equal(urls(pickPages(hubs, Object.fromEntries(hubs.map((p) => [p.url, "2027-01-15"])), today)), "", "all sent this week");
  const many = Array.from({ length: 900 }, (_, i) => ({ url: `h${i}` }));
  assert.equal(pickPages(many, Object.fromEntries(many.map((p) => [p.url, "2027-01-02"])), today).length, INDEXNOW_REFRESH_MAX, "hubs sent on one day come back a few a day");
  const next = nextState(hubs, sent, [hubs[3]!, { url: hubs[0]!.url, cents: 14999 }], today);
  assert.equal(next["https://mtgcompare.app/d"], today);
  assert.equal(next["https://mtgcompare.app/a"], `${today} 14999`, "a product is remembered with the price it was sent at");
  assert.equal(next["https://mtgcompare.app/gone"], undefined, "a page no longer on the list is forgotten");
  const script = read("scripts/indexnow-submit.ts");
  assert.match(script, /pickPages\(pages, state, today\)/);
  assert.doesNotMatch(script, /plan\.urls\.slice\(i/, "never the whole sitemap");
});

test("a product goes again when its price moved 5% or more, a page of any kind once after the words on it changed", () => {
  const today = "2027-01-20";
  const p = (cents: number | null) => [{ url: "x", cents }];
  const due = (cents: number | null, was: string) => pickPages(p(cents), { x: was }, today).length === 1;
  assert.equal(due(10499, "2026-12-24 10000"), false, "4.99%");
  assert.equal(due(10500, "2026-12-24 10000"), true, "5% up");
  assert.equal(due(9500, "2026-12-24 10000"), true, "5% down");
  assert.equal(due(null, "2026-12-24 10000"), false, "sold out: again when a price comes back");
  assert.equal(due(10000, "2026-12-24"), true, "its first price");
  assert.equal(due(10000, "2026-12-22 10000"), true, "sent before the words changed");
  assert.equal(pickPages([{ url: "x" }], { x: "2026-12-22" }, "2026-12-22").length, 0, "but not before that day");
  assert.match(INDEXNOW_REWORDED, /^20\d\d-\d\d-\d\d$/);
});

test("the engines hear of every product page open to them, not only the ones the sitemap names for Google", () => {
  const stats = JSON.parse(read("data/public/product-stats.json"));
  const products = JSON.parse(read("data/public/products.json"));
  const open = openProductPages("https://mtgcompare.app", stats, products);
  assert.equal(new Set(open.map((p) => p.url)).size, open.length, "no address twice");
  for (const p of open) assert.match(p.url, /^https:\/\/mtgcompare\.app\/(us|au|uk|ca|nz|eu|sg)\/p\/[a-z0-9-]+$/);
  assert.ok(open.some((p) => p.url.includes("/eu/p/")), "EU, NZ and SG pages are closed to Googlebot only");
  const stat = (o: object) => ({ productId: "1", market: "UK", inStockStores: 0, listedStores: 0, marketplaceOpen: false, lowestPriceCents: null, ...o });
  const one = [{ id: "1", slug: "a-box", productType: "Play Booster Box" }];
  assert.deepEqual(openProductPages("https://x.test", [stat({ listedStores: 2 })], one), [], "two listings: hidden from every engine, so never sent");
  assert.deepEqual(openProductPages("https://x.test", [stat({ listedStores: 3, inStockStores: 1, lowestPriceCents: 9999 })], one), [{ url: "https://x.test/uk/p/a-box", cents: 9999 }]);
  assert.deepEqual(
    pingPages(["https://x.test/uk", "https://x.test/uk/p/a-box"], [{ url: "https://x.test/uk/p/b", cents: 5 }, { url: "https://x.test/uk/p/a-box", cents: 9999 }]),
    [{ url: "https://x.test/uk" }, { url: "https://x.test/uk/p/a-box", cents: 9999 }, { url: "https://x.test/uk/p/b", cents: 5 }],
    "the sitemap in its own order, then the rest",
  );
});

test("the job needs no install: the ping's modules import no package", () => {
  for (const f of ["src/lib/indexnow.ts", "src/lib/index-tiers.ts", "scripts/indexnow-submit.ts"])
    for (const [, from] of read(f).matchAll(/^import .* from "([^"]+)"/gm)) assert.match(from!, /^(node:|\.\.?\/)/, `${f} imports ${from}`);
});
