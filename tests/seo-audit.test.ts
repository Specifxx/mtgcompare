// SEO audit (2026-11-03): every product, set and eBay photo carries a name as alt text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(p, "utf8");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

test("no page or component draws a photo with empty alt text (share images and the quick view aside)", () => {
  for (const f of walk("src").filter((f) => /\.(tsx|ts)$/.test(f) && !f.includes("opengraph-image") && !f.includes("/og/") && !f.endsWith("QuickView.tsx") && !f.endsWith("Flag.tsx") && !f.endsWith("home/Hero.tsx") && !f.endsWith("home/PageFan.tsx"))) {
    // home/Hero.tsx and home/PageFan.tsx: art inside an aria-hidden box, shown again with its name in the lists below.
    // Flag.tsx: a decorative flag beside its region\'s written name (alt="" so the name is not read twice), not a photo.
    assert.ok(!/<img\b[^>]*\balt=""/.test(read(f)), f);
  }
});

test("old singles URLs still 301 to the sealed site", () => {
  const cfg = read("next.config.js");
  assert.match(cfg, /source: "\/sets\/:set\*", destination: "\/us\/sets", permanent: true/);
  assert.match(cfg, /:path\(card\|cards\|singles/);
});

// Technical SEO audit (2026-12-21): /methodology and /feedback were pages, but the old singles site's redirect rules in
// next.config.js still named them, so both 308'd to /about: the footer link on every page and a sitemap URL led to a redirect.
// No page that exists, and no URL the static sitemap lists, may be caught by a redirect rule.
test("no redirect rule shadows a page that exists or a URL the sitemap lists", async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const config = require("../next.config.js") as { redirects: () => Promise<{ source: string; destination: string; has?: unknown }[]> };
  const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match") as {
    getPathMatch: (source: string, opts: { strict: boolean; removeUnnamedParams: boolean; sensitive: boolean }) => (path: string) => false | Record<string, string>;
  };
  const rules = (await config.redirects()).filter((r) => !r.has);
  const caught = (path: string) => rules.find((r) => getPathMatch(r.source, { strict: true, removeUnnamedParams: true, sensitive: false })(path));
  // The (site) group's own static pages: src/app/(site)/<name>/page.tsx with no dynamic segment.
  const pages = walk("src/app/(site)")
    .filter((f) => f.endsWith("page.tsx") && !f.includes("["))
    .map((f) => "/" + f.replace(/\\/g, "/").replace(/^src\/app\/\(site\)\/?/, "").replace(/\/?page\.tsx$/, ""))
    .filter((p) => p !== "/");
  assert.ok(pages.includes("/methodology") && pages.includes("/feedback"));
  for (const p of pages) assert.equal(caught(p)?.source, undefined, `${p} is a page but a redirect catches it`);
  // Every region route (src/app/[region]/**/page.tsx), in every region, with sample values for its dynamic segments: the old
  // "/<region>/sealed/<slug>" rule caught /au/sealed/page/2 the same way until 2026-12-21.
  const { REGION_LIST } = await import("../src/lib/regions");
  const { TOOLS } = await import("../src/content/tools");
  const regionRoutes = walk("src/app/[region]")
    .filter((f) => f.endsWith("page.tsx"))
    .map((f) => f.replace(/\\/g, "/").replace(/^src\/app\/\[region\]/, "").replace(/\/?page\.tsx$/, ""));
  for (const r of REGION_LIST) {
    for (const route of regionRoutes) {
      const samples = route.includes("[tool]") ? TOOLS.map((t) => route.replace("[tool]", t.slug)) : [route.replace("[n]", "2").replace(/\[[^\]]+\]/g, "some-slug")];
      for (const rest of samples) assert.equal(caught(`/${r.region}${rest}`)?.source, undefined, `/${r.region}${rest} is a page but a redirect catches it`);
    }
  }
  const { staticSitemap } = await import("../src/lib/sitemap");
  for (const u of staticSitemap({})) {
    const path = new URL(u.url).pathname;
    assert.equal(caught(path)?.source, undefined, `${path} is in the sitemap but a redirect catches it`);
  }
});
