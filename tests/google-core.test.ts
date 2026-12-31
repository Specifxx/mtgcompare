import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { googleReadsProduct, googleReadsSet, OTHER_REGIONS_FROM } from "../src/lib/google-core";
import { regionSitemap } from "../src/lib/sitemap";
import { REGIONS } from "../src/lib/regions";
import { SETS } from "../src/lib/sets";

// The owner, 31 December 2026: "lets cut down on stuff to make our SEO better - less is more".

const old = SETS.find((s) => s.releaseDate < "2019-01-01")!;
const fresh = SETS.find((s) => s.releaseDate >= "2026-06-01")!;
const box = (setCode: string | null, productType = "Play Booster Box") => ({ slug: "x", productType, setCode });

test("Google keeps every US page but the Secret Lair drops nobody found, and recent sets everywhere", () => {
  assert.equal(googleReadsProduct("us", box(old.code)), true);
  assert.equal(googleReadsProduct("uk", box(old.code)), false);
  assert.equal(googleReadsProduct("uk", box(fresh.code)), true);
  assert.equal(googleReadsProduct("us", box(null, "Secret Lair Drop")), false);
  assert.equal(googleReadsProduct("us", { slug: "secret-lair-drop-notebook-genius-traditional-foil-edition", productType: "Secret Lair Drop", setCode: null }), true, "one Google shows keeps its place");
  assert.equal(googleReadsProduct("ca", box(null)), true, "a product of no set is not judged by a date");
});

test("the sitemap, the page's robots tag and hreflang follow the one rule", () => {
  const codes = SETS.map((s) => s.code);
  const slugs = (region: "us" | "sg") => regionSitemap(REGIONS[region], { typeLabels: [], setCodes: codes, productSlugs: [], lastmod: null }).map((e) => e.url.split("/sets/")[1]);
  assert.equal(slugs("us").length, SETS.length);
  assert.ok(slugs("sg").length < SETS.length);
  for (const s of SETS) assert.equal(slugs("sg").includes(s.slug), googleReadsSet("sg", s), s.slug);
  assert.ok(SETS.filter((s) => s.releaseDate >= OTHER_REGIONS_FROM).every((s) => googleReadsSet("sg", s)));
  const p = readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.match(p, /\(noindex \|\| !forGoogle\) && !productNoindex\(loaded\.here, p\.productType\) \? "google" : noindex/);
  assert.match(p, /if \(!googleReadsProduct\(x\.region, p\)\) return false;/);
  assert.match(readFileSync("src/app/[region]/sets/[set]/page.tsx", "utf8"), /noindex: googleReadsSet\(r\.region, s\) \? undefined : "google"/);
  assert.match(readFileSync("src/app/sitemap.ts", "utf8"), /googleReadsProduct\(market\.toLowerCase\(\), r\.product\)/);
});
