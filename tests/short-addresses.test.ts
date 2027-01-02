import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { REGION_LIST } from "../src/lib/regions";
import { PRODUCT_TYPES } from "../src/lib/sealed-title";

// The short addresses people and assistants try first (23 Dec 2026: ChatGPT opened /us/preorders and /uk/preorders for a shopper, twice in
// an hour, and got a 404 each time). Each one leads to the page that has the answer, in the visitor's own market, in one hop.

const require = createRequire(import.meta.url);
type Rule = { source: string; destination: string; permanent: boolean; has?: unknown };
const config = require("../next.config.js") as { redirects: () => Promise<Rule[]> };
const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match") as {
  getPathMatch: (source: string, opts: { strict: boolean; removeUnnamedParams: boolean; sensitive: boolean }) => (path: string) => false | Record<string, string>;
};

/** Where the first rule that catches this address sends it, or null when a page answers. */
async function target(path: string): Promise<string | null> {
  for (const r of (await config.redirects()).filter((x) => !x.has)) {
    const params = getPathMatch(r.source, { strict: true, removeUnnamedParams: true, sensitive: false })(path);
    if (params) return r.destination.replace(/:(\w+)\*?/g, (_, k: string) => String(params[k] ?? ""));
  }
  return null;
}

test("pre-orders: the bare address leads to the release dates, where every set on pre-order is; a set's own page is untouched", async () => {
  for (const r of REGION_LIST) {
    for (const word of ["preorders", "pre-orders", "preorder", "pre-order"]) assert.equal(await target(`/${r.region}/${word}`), `/${r.region}/releases`);
    assert.equal(await target(`/${r.region}/preorders/nauctis-the-sunken-realm`), null);
    assert.equal(await target(`/${r.region}/releases`), null);
  }
});

test("a kind of product without /type/ leads to its page, in every market, for every kind we have a page for", async () => {
  for (const r of REGION_LIST) {
    // "decks" was a section of the old singles site in five markets; that rule sends it to the sealed list.
    for (const t of PRODUCT_TYPES.filter((x) => x.slug !== "decks")) {
      assert.equal(await target(`/${r.region}/${t.slug}`), `/${r.region}/type/${t.slug}`);
      assert.equal(await target(`/${r.region}/type/${t.slug}`), null, `${t.slug}'s own page`);
    }
    assert.equal(await target(`/${r.region}/booster-boxes`), `/${r.region}/type/play-booster-boxes`);
    assert.equal(await target(`/${r.region}/type/booster-boxes`), `/${r.region}/type/play-booster-boxes`);
  }
});

test("a product or a set under the name another shop would use leads to ours", async () => {
  assert.equal(await target("/ca/product/final-fantasy-collector-booster-box"), "/ca/p/final-fantasy-collector-booster-box");
  assert.equal(await target("/us/products/edge-of-eternities-play-booster-box"), "/us/p/edge-of-eternities-play-booster-box");
  assert.equal(await target("/product/final-fantasy-collector-booster-box"), "/us/p/final-fantasy-collector-booster-box");
  assert.equal(await target("/eu/set/marvel-darkhold-destiny"), "/eu/sets/marvel-darkhold-destiny");
  assert.equal(await target("/us/p/final-fantasy-collector-booster-box"), null);
  assert.equal(await target("/us/sets/marvel-darkhold-destiny"), null);
});

test("the guessed search address opens the product list in every market (the question mark part rides along)", async () => {
  for (const r of REGION_LIST) assert.equal(await target(`/${r.region}/search`), `/${r.region}/sealed`);
});

test("the market and budget pages answer in every market; the old singles site's deeper market addresses still lead to sealed", async () => {
  for (const r of REGION_LIST) for (const p of ["market", "budget"]) assert.equal(await target(`/${r.region}/${p}`), null, `/${r.region}/${p}`);
  assert.equal(await target("/uk/market/modern"), "/uk/sealed");
});
