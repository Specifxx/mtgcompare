import assert from "node:assert/strict";
import { test } from "node:test";
import { readStore } from "../src/lib/importer";
import type { StoreConfig } from "../src/lib/stores";

const BOXES = ["Play Booster Box", "Collector Booster Box", "Bundle", "Play Booster Pack"].map((t) => `Magic: The Gathering - Aetherdrift - ${t}`);
type Shelf = { titles: string[]; available?: boolean };

/** Read a Shopify shop whose collections hold `shelves`; a handle it does not know answers empty, as Shopify does. */
async function read(host: string, configured: string[], shelves: Record<string, Shelf>, refuse: string[] = []) {
  const base = `https://${host}`;
  const asked: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    const path = new URL(String(url)).pathname;
    if (path === "/meta.json") return Response.json({ currency: "USD", country: "US" });
    if (path === "/sitemap.xml") return new Response(`<loc>${base}/sitemap_collections_1.xml</loc>`);
    if (path === "/sitemap_collections_1.xml") return new Response(Object.keys(shelves).map((h) => `<loc>${base}/collections/${h}</loc>`).join(""));
    const handle = path.match(/^\/collections\/(.+)\/products\.json$/)?.[1];
    if (!handle) return new Response("", { status: 404 });
    asked.push(handle);
    if (refuse.includes(handle)) return new Response("", { status: 429, headers: { "retry-after": "0.001" } });
    const { titles, available = true } = shelves[handle] ?? { titles: [] };
    return Response.json({ products: titles.map((title) => ({ handle: title.toLowerCase().replace(/\W+/g, "-"), title, variants: [{ id: 1, price: title.includes("Pack") ? "5.99" : "150.00", available, title: "Default Title" }] })) });
  }) as typeof fetch;
  try {
    const store: StoreConfig = { key: "x", name: "X", base, market: "US", platform: "shopify", country: "US", collections: configured };
    const r = await readStore(store);
    return { asked, ok: r.ok, rediscovered: r.rediscovered, inStock: r.rows.filter((x) => x.inStock).length };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test("a shop whose old collection is left with sold-out boxes is looked up again", async () => {
  // five6gaming.com, 30 December 2026: "mtg-sealed" kept a few products, 48 more were in "in-stock-magic-the-gathering-sealed".
  const r = await read("moved.test", ["mtg-sealed"], { "mtg-sealed": { titles: ["Magic: The Gathering - Foundations - Bundle"], available: false }, "in-stock-magic-the-gathering-sealed": { titles: BOXES } });
  assert.deepEqual([r.ok, r.rediscovered, r.inStock], [true, true, 4]);
});

test("a shop whose collections still sell three sealed products is not asked for more", async () => {
  const r = await read("fine.test", ["mtg-sealed"], { "mtg-sealed": { titles: BOXES.slice(0, 3) }, "mtg-boosters": { titles: BOXES } });
  assert.deepEqual([r.asked, r.rediscovered], [["mtg-sealed"], false]);
});

test("a shop that turns the search away keeps what its own collection held", async () => {
  const r = await read("limit.test", ["mtg-sealed"], { "mtg-sealed": { titles: BOXES.slice(0, 1) }, "mtg-boosters": { titles: BOXES } }, ["mtg-boosters"]);
  assert.deepEqual([r.ok, r.inStock], [true, 1]);
});
