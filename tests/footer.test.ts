import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { footerSisters } from "../src/lib/family-network";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("footer: one link to /our-sites, which lists every other site once by name (2026-11-08: no site-wide keyword cross-links)", () => {
  const footer = src("src/components/Footer.tsx");
  assert.match(footer, /href="\/our-sites"/);
  assert.doesNotMatch(footer, /footerSisters|NETWORK_PAGE|https?:\/\//, "no external site links in the footer");
  const page = src("src/app/(site)/our-sites/page.tsx");
  assert.match(page, /FAMILY_SITES\.filter\(\(s\) => s\.id !== "mtg" && sameSide\("mtg", s\.id\)\)/);
  // One site per game (owner, 2026-12-28): links between our own sites are for people; Google does not count them.
  assert.match(page, /rel="noopener nofollow"/);
  assert.doesNotMatch(page, /rel="noopener"|sponsored/);
  assert.ok(footerSisters("mtg").length > 0, "the shared helper still exists for the other sites");
});

test("footer: TCGplayer data notice (TCGplayer API terms, image-licence report 2026-11-17)", () => {
  assert.match(src("src/components/Footer.tsx"), /This product uses TCGplayer data but is not endorsed or certified by TCGplayer\./);
});
