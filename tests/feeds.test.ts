import assert from "node:assert/strict";
import { test } from "node:test";
import { CONVENTIONAL_MAGIC, findMagicCollections, rankCollections, type CollectionRead } from "../src/lib/feeds";
import { RateLimitedError } from "../src/lib/scrape-http";
import { identify, isIdentity } from "../src/lib/sealed-title";

const BOX = ["Play Booster Box", "Collector Booster Box", "Bundle"].map((t) => `Magic: The Gathering - Aetherdrift - ${t}`);
const SINGLE = ["Lightning Bolt (Foil) [Magic 2011]"];
const product = (title: string) => ({ id: title, title, url: "https://x.test/products/x", imageUrl: null, currency: null, variants: [{ priceCents: 15000, available: !title.startsWith("SOLD ") }] });

/** Look for a shop's collections where its sitemap names `listed` and `holds` says what each one sells. Returns the handles asked for, and those with products. */
async function look(host: string, listed: string[], holds: Record<string, string[]>, opts: { configured?: string[]; answers?: boolean; limitAfter?: number } = {}) {
  const base = `https://${host}`;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    const path = new URL(String(url)).pathname;
    if (path === "/sitemap.xml") return new Response(`<loc>${base}/sitemap_collections_1.xml</loc>`);
    if (path === "/sitemap_collections_1.xml") return new Response(listed.map((h) => `<loc>${base}/collections/${h}</loc>`).join(""));
    return new Response("", { status: 404 });
  }) as typeof fetch;
  const asked: string[] = [];
  try {
    const reads = await findMagicCollections(
      { base, collections: opts.configured ?? ["old"] },
      {
        answers: opts.answers ?? true,
        sealed: (title) => isIdentity(identify(title)),
        read: async (handle): Promise<CollectionRead> => {
          asked.push(handle);
          if (asked.length > (opts.limitAfter ?? Infinity)) throw new RateLimitedError("429");
          return { handle, ok: true, products: (holds[handle] ?? []).map(product) };
        },
      },
    );
    return { asked, found: reads.filter((r) => r.products.length).map((r) => r.handle) };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test("a Magic collection in a shop's sitemap is a candidate, sealed first; another game's and single cards are not", () => {
  assert.deepEqual(
    rankCollections(["pokemon-booster-boxes", "mtg", "magic-the-gathering-singles", "mtg-sealed-boxes", "sealed", "pokemon-magic-sealed"]),
    ["mtg-sealed-boxes", "mtg", "sealed"],
  );
});

test("a renamed collection the sitemap does not name is found by its usual name, and the search stops there", async () => {
  // bossminis.co.uk: "magic-the-gathering-sealed-product" became "mtg-sealed".
  const r = await look("a.test", ["pokemon"], { "mtg-sealed": BOX, "magic-the-gathering": BOX }, { configured: ["magic-the-gathering-sealed-product"] });
  assert.deepEqual(r, { asked: ["magic-the-gathering-sealed", "mtg-sealed"], found: ["mtg-sealed"] });
});

test("a Magic collection in the sitemap is taken without guessing", async () => {
  const r = await look("b.test", ["mtg-sealed-boxes", "pokemon"], { "mtg-sealed-boxes": BOX });
  assert.deepEqual(r, { asked: ["mtg-sealed-boxes"], found: ["mtg-sealed-boxes"] });
});

test("the sitemap still naming the old, empty collection does not stop the search, and nothing is asked for twice", async () => {
  const r = await look("c.test", ["mtg-precons"], { "mtg-sealed": BOX }, { configured: ["mtg-precons"] });
  assert.deepEqual(r, { asked: ["magic-the-gathering-sealed", "mtg-sealed"], found: ["mtg-sealed"] });
});

test("a collection of single cards does not end the search, and the shop's store-wide sealed collection is kept", async () => {
  const r = await look("d.test", ["sealed"], { sealed: BOX, "magic-the-gathering": SINGLE });
  assert.deepEqual(r, { asked: ["sealed", ...CONVENTIONAL_MAGIC], found: ["sealed", "magic-the-gathering"] });
});

test("a shop that served none of its collections is not asked for guesses", async () => {
  const r = await look("e.test", ["pre-orders"], {}, { answers: false });
  assert.deepEqual(r.asked, ["pre-orders"]);
});

test("a Magic collection with one sealed product does not end the search", async () => {
  const r = await look("f.test", ["mtg-jumpstart"], { "mtg-jumpstart": BOX.slice(0, 1), "mtg-sealed": BOX });
  assert.deepEqual(r.found, ["mtg-jumpstart", "mtg-sealed"]);
});

test("a shop that turns us away on a guess keeps what it had served; with nothing served it is a refusal", async () => {
  const r = await look("g.test", ["sealed"], { sealed: BOX }, { limitAfter: 2 });
  assert.deepEqual(r.found, ["sealed"]);
  assert.equal(r.asked.length, 3);
  await assert.rejects(look("h.test", [], {}, { limitAfter: 1 }), RateLimitedError);
});

test("a collection of sold-out boxes does not end the search", async () => {
  const r = await look("i.test", ["mtg-sealed-2024"], { "mtg-sealed-2024": BOX.map((t) => `SOLD ${t}`), "mtg-sealed": BOX });
  assert.deepEqual(r.found, ["mtg-sealed-2024", "mtg-sealed"]);
});
