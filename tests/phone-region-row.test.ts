// The region row shows on a phone's home page (owner, 2027-01-01: "On mobile phone we should include the region switcher on the
// home page to pick a region"). DECISIONS.md, 2027-01-01.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the home page's region row is drawn on phones", () => {
  for (const f of ["src/app/(site)/page.tsx", "src/app/[region]/page.tsx"]) assert.match(read(f), /<div className="region-strip[ "]|<RegionStrip\b/, f);
  const css = read("src/app/globals.css");
  const strip = css.slice(css.indexOf("region-strip:start"), css.indexOf("region-strip:end"));
  assert.match(strip, /@media \(max-width: 639\.98px\) \{\s*\.region-strip \{ display: block;/);
  assert.match(strip, /min-height: 44px/, "a finger-sized target");
  // No rule hides it again.
  assert.doesNotMatch(css.replace(strip, ""), /\.hero-markets,\s*(?:\.[\w-]+,\s*)*\.[\w-]+ \{\s*display: none/);
});
