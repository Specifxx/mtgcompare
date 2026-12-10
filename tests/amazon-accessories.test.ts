// "Protect your pulls" (owner, 2026-12-10): Amazon card-care picks under the price table. Exact product-name searches, the
// region's own tag and sub-tag, sponsored rel, an Ad label, the Associates statement, no price, US/UK/CA only, never a pop-up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ACCESSORY_PICKS, accessoryUrl, showsAccessories } from "../src/lib/amazon-accessories";
import { AMAZON_DISCLOSURE as AMAZON_ASSOCIATE_STATEMENT, REL_AMAZON as AMAZON_REL, amazonFor } from "../src/lib/amazon";
import { PLACEMENTS as AMAZON_PLACEMENTS } from "../src/lib/affiliate";
import { AmazonAccessories } from "../src/components/AmazonAccessories";

(globalThis as unknown as { React: typeof React }).React = React;
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("only the US, the UK and Canada", () => {
  for (const r of ["us", "au", "uk", "ca", "nz", "eu", "sg"] as const) assert.equal(showsAccessories(r), ["us", "uk", "ca"].includes(r), r);
});

test("each link: exact product-name search on the region's Amazon, its tag, the accessory sub-tag", () => {
  assert.ok((AMAZON_PLACEMENTS as readonly string[]).includes("amazon-accessory"));
  for (const region of ["us", "uk", "ca"] as const) {
    const a = amazonFor(region)!;
    for (const p of ACCESSORY_PICKS) {
      const u = new URL(accessoryUrl(region, p)!);
      assert.equal(u.origin + u.pathname, `https://${a.host}/s`);
      assert.equal(u.searchParams.get("k"), p.query, "searched exactly as named, nothing prepended");
      assert.ok(p.query.split(" ").length >= 4, "a product name, never a bare keyword");
      assert.equal(u.searchParams.get("tag"), a.tag);
      assert.equal(u.searchParams.get("ascsubtag"), `mtg-${region}-amazon-accessory`);
    }
  }
  assert.equal(accessoryUrl("au", ACCESSORY_PICKS[0]), null);
  assert.equal(accessoryUrl("eu", ACCESSORY_PICKS[0]), null);
});

test("the block: Ad label, statement, sponsored links, no price; nothing outside US/UK/CA", () => {
  const html = renderToStaticMarkup(React.createElement(AmazonAccessories, { region: "us", page: "/us/p/x" }));
  assert.match(html, />Ad</);
  assert.ok(html.includes(AMAZON_ASSOCIATE_STATEMENT));
  const links = [...html.matchAll(/<a [^>]*href="(https:\/\/www\.amazon\.com\/s[^"]*)"[^>]*rel="([^"]*)"/g)];
  assert.equal(links.length, ACCESSORY_PICKS.length);
  for (const l of links) assert.equal(l[2], AMAZON_REL);
  assert.doesNotMatch(html.replace(/href="[^"]*"/g, ""), /[$£€]\s?\d|\d+\.\d{2}/, "no price of any kind");
  assert.doesNotMatch(html, /<h[1-6]/, "no heading: the page outline is unchanged");
  assert.equal(renderToStaticMarkup(React.createElement(AmazonAccessories, { region: "au", page: "/au/p/x" })), "");
  assert.equal(renderToStaticMarkup(React.createElement(AmazonAccessories, { region: "eu", page: "/eu/p/x" })), "");
});

test("placed under the price table only, never on a sold-out page or a pre-order, never in the quick view or a dock", () => {
  const page = src("app/[region]/p/[slug]/page.tsx");
  assert.match(page, /\{best && !pre && <AmazonAccessories/, "only while a store has it in stock: never on a sold-out page");
  for (const f of ["components/QuickView.tsx", "components/EbayStrip.tsx"]) assert.doesNotMatch(src(f), /AmazonAccessories/);
});
