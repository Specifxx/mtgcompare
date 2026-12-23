// The end of a guide (2026-12-23): six guides near to it as tiles, every other one as a line in a folded list, so the page ends soon after
// the guide does and each guide is still linked from every other.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GUIDE_BY_SLUG, GUIDES, guideRegions, guidesFor } from "../src/content/guides";
import { MoreGuides } from "../src/content/guides/kit";
import { guideSet, nearGuides } from "../src/content/guides/near";
import { REGIONS } from "../src/lib/regions";

(globalThis as unknown as { React: typeof React }).React = React;

test("a guide ends with six others of its region, never itself or one about a moment that has passed", () => {
  for (const g of GUIDES) {
    for (const region of guideRegions(g)) {
      const near = nearGuides(g, region);
      assert.equal(new Set(near).size, 6, `${g.slug}/${region}`);
      assert.ok(near.every((x) => x !== g && !x.dated && guideRegions(x).includes(region)), `${g.slug}/${region}`);
    }
  }
});

test("a set's guide goes with the sets released closest to it, a general one with its own kind", () => {
  // Every guide that says it is about one set is read as that set.
  for (const g of GUIDES) if (/-mtg-(which-product-to-buy|sealed-prices)$/.test(g.slug)) assert.ok(guideSet(g.slug), g.slug);
  assert.equal(guideSet("avatar-last-airbender-mtg-sealed-prices")?.name, "Avatar: The Last Airbender");
  assert.equal(guideSet("where-to-buy-mtg-booster-boxes-australia"), null);
  const near = (slug: string) => nearGuides(GUIDE_BY_SLUG.get(slug as never)!, "us").map((g) => g.slug);
  assert.deepEqual(near("star-trek-mtg-which-product-to-buy").slice(0, 3), ["reality-fracture-mtg-which-product-to-buy", "nauctis-mtg-which-product-to-buy", "the-hobbit-mtg-which-product-to-buy"]);
  assert.equal(near("collector-booster-box-prices")[0], "is-a-collector-booster-box-worth-it");
  assert.ok(near("mtg-booster-box-prices").every((s) => !guideSet(s)));
});

test("every other guide of the region is linked once: six as tiles, the rest in a folded list", () => {
  for (const region of ["us", "au", "sg"] as const) {
    const g = GUIDE_BY_SLUG.get("how-many-packs-in-magic-products")!;
    const html = renderToStaticMarkup(React.createElement(MoreGuides, { r: REGIONS[region], guide: g }));
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual([...links].sort(), guidesFor(region).filter((x) => x !== g).map((x) => `/${region}/guides/${x.slug}`).sort());
    assert.equal((html.match(/<img /g) ?? []).length, 6);
    assert.match(html, /<details class="card[^"]*"><summary/, "folded until it is opened");
    assert.ok(html.indexOf("<details") > html.lastIndexOf("<img "));
  }
});
