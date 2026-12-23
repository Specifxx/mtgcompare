// The pre-order pages' share card (app/og/preorders/[set]): the set's date and name beside its products in TCGplayer's photos, no price,
// CDN-cached, and the page's og:image. The photos come with the set's products: no set waits for somebody to add them.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs, { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { decode, encode } from "jpeg-js";
import React from "react";
import { GET } from "../src/app/og/preorders/[set]/route";
import { trimmed } from "../src/lib/og/trim";
import { placed, preorderOgPath, preorderPhotoUrls, SPACE } from "../src/lib/preorder-og";
import { buildPublicFiles, type Tables } from "../src/lib/public-data/export";
import { resetPublicData } from "../src/lib/public-data/store";

// tsx compiles the route's JSX to React.createElement (Next uses the automatic runtime).
(globalThis as { React?: unknown }).React = React;

const ROUTE = readFileSync(new URL("../src/app/og/preorders/[set]/route.tsx", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
const photoUrl = (id: number) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg`;

/** A photo as TCGplayer sends one: a product in one colour, with white around it. */
function photo(colour: [number, number, number], product = { left: 100, top: 50, width: 200, height: 300 }, side = 400): Buffer {
  const data = Buffer.alloc(side * side * 4, 255);
  for (let y = product.top; y < product.top + product.height; y++) for (let x = product.left; x < product.left + product.width; x++) data.set(colour, (y * side + x) * 4);
  return encode({ width: side, height: side, data }, 90).data;
}

test("the photos: the play box in front, then the collector box, the bundle and a pack, TCGplayer's only, one a product type", () => {
  const p = (productType: string, id: number | string, listedStores: number) => ({ productType, listedStores, imageUrl: typeof id === "number" ? photoUrl(id) : id });
  const shop = "https://cdn.shopify.com/s/files/1/1/files/play-booster-pack.png";
  assert.deepEqual(
    preorderPhotoUrls([
      p("Commander Deck", 7, 46),
      p("Commander Deck", 8, 52),
      p("Play Booster Box Case", 9, 99),
      p("Play Booster Pack", shop, 46),
      p("Draft Night", 5, 104),
      p("Collector Booster Pack", 4, 50),
      p("Bundle", 3, 122),
      p("Collector Booster Box", 2, 111),
      p("Play Booster Box", 1, 132),
      { productType: "Scene Box", listedStores: 5, imageUrl: null },
    ]),
    [1, 2, 3, 4, 8, 5].map(photoUrl),
    "a shop's photo of the play pack is left out, so the collector pack takes its place",
  );
  // A set with none of the types named first: what the most stores sell.
  assert.deepEqual(preorderPhotoUrls([p("Scene Box", 5, 30), p("Draft Night", 6, 104)]), [6, 5].map(photoUrl));
  assert.equal(preorderPhotoUrls(["a", "b", "c", "d", "e", "f", "g"].map((t, i) => p(t, i, 9 - i))).length, 6, "two more than there are places");
});

test("a photo loses the white around its product, and a white photo is no photo", () => {
  const cut = trimmed(photo([210, 48, 10]));
  assert.ok(Math.abs(cut.width - 208) <= 16 && Math.abs(cut.height - 308) <= 16, `${cut.width} x ${cut.height}`);
  const got = decode(Buffer.from(cut.src.split(",")[1], "base64"), { useTArray: true });
  assert.deepEqual([got.width, got.height], [cut.width, cut.height]);
  assert.throws(() => trimmed(photo([255, 255, 255])));
});

test("one photo to four stand inside the picture, in the middle of their space, each in its own shape", () => {
  const shapes = [{ width: 293, height: 400 }, { width: 400, height: 377 }, { width: 272, height: 400 }, { width: 219, height: 400 }, { width: 400, height: 367 }].map((s, i) => ({ ...s, src: String(i) }));
  assert.deepEqual(placed([]), []);
  for (let n = 1; n <= 5; n++) {
    const stand = placed(shapes.slice(0, n));
    assert.equal(stand.length, Math.min(n, 4));
    const [left, right] = [Math.min(...stand.map((p) => p.left)), Math.max(...stand.map((p) => p.left + p.width))];
    assert.ok(left >= 0 && Math.abs(left + right - SPACE.width) < 0.01, `${n}: ${left} to ${right}`);
    for (const p of stand) {
      const s = shapes[Number(p.src)];
      assert.ok(Math.abs(p.width / p.height - s.width / s.height) < 0.001, "not stretched");
      assert.ok(p.top >= 0 && p.top + p.height <= SPACE.height);
    }
    assert.deepEqual(stand.map((p) => p.layer), stand.map((p) => p.layer).sort(), "the ones behind are drawn first");
  }
});

test("the picture shows the set's products, a day in the CDN; with no photo it is the words alone, a minute", async () => {
  const at = new Date("2026-12-23T00:00:00Z");
  const product = (id: number, productType: string) => ({ id: `p${id}`, groupKey: `trk|${id}`, slug: `p${id}`, name: `Star Trek ${productType}`, productType, setCode: "trk", imageUrl: photoUrl(id), createdAt: at });
  const stat = (id: number) => ({ productId: `p${id}`, market: "US", lowestPriceCents: 100, inStockStores: 3, listedStores: 5, marketplaceOpen: false, medianOpenCents: 100 });
  const tables: Tables = { Product: [product(1, "Play Booster Box"), product(2, "Collector Booster Box")], Offer: [], ProductStat: [stat(1), stat(2)], StoreStat: [], EbayListing: [] };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mtg-preorder-og-"));
  for (const [name, body] of buildPublicFiles(tables, { generatedAt: at, source: "test" })) fs.writeFileSync(path.join(dir, name), body);
  const saved = { PUBLIC_DATA_MODE: process.env.PUBLIC_DATA_MODE, PUBLIC_DATA_DIR: process.env.PUBLIC_DATA_DIR, DATABASE_URL: process.env.DATABASE_URL, DC2: process.env.DC2 };
  // An unreachable database: a query the file engine refused would fall through to it and fail the test.
  Object.assign(process.env, { PUBLIC_DATA_MODE: "files", PUBLIC_DATA_DIR: dir, DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:1/none" });
  delete process.env.DC2;
  resetPublicData();
  const realFetch = globalThis.fetch;
  const draw = async () => {
    const res = await GET(new Request(`https://x${preorderOgPath("star-trek")}`), { params: { set: "star-trek" } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/jpeg");
    assert.equal(res.headers.get("cache-control"), "public, max-age=0", "in place of next/og's own year");
    const { width, height, data } = decode(Buffer.from(await res.arrayBuffer()), { useTArray: true });
    assert.deepEqual([width, height], [1200, 630]);
    let blue = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 60 && data[i + 1] < 60 && data[i + 2] > 180) blue++;
    return { blue, cdn: res.headers.get("vercel-cdn-cache-control") ?? "" };
  };
  try {
    const asked: string[] = [];
    globalThis.fetch = (async (url: string) => {
      asked.push(url);
      return url.includes("/2_") ? new Response("", { status: 403 }) : new Response(new Uint8Array(photo([10, 20, 220], { left: 50, top: 80, width: 300, height: 240 })));
    }) as unknown as typeof fetch;
    const shown = await draw();
    assert.deepEqual(asked.sort(), [1, 2].map((id) => photoUrl(id).replace("1000x1000", "400x400")), "at the size it draws them");
    assert.ok(shown.blue > 40_000, `the box is drawn, though the other photo did not come: ${shown.blue} of its pixels`);
    assert.match(shown.cdn, /s-maxage=86400/);

    globalThis.fetch = (async () => {
      throw new Error("no answer");
    }) as unknown as typeof fetch;
    const words = await draw();
    assert.equal(words.blue, 0);
    assert.match(words.cdn, /s-maxage=60$/, "the next request asks for the photos again");
  } finally {
    globalThis.fetch = realFetch;
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    resetPublicData();
  }
  assert.equal((await GET(new Request("https://x/og/preorders/nope"), { params: { set: "nope" } })).status, 404);
});

test("the card is not prerendered and shows no price", () => {
  assert.doesNotMatch(ROUTE, /generateStaticParams|export const revalidate|money\(|[pP]riceCents/);
  assert.match(ROUTE, /export const dynamic = "force-dynamic"/);
});

test("a set that is out no longer says pre-order (Star Trek still did six weeks after its release)", () => {
  assert.match(ROUTE, /isPreorderSet\(set\.code\) \? "pre-order prices" : "store prices"/);
});

test("the pre-order page's og:image is the card", () => {
  const page = readFileSync(new URL("../src/app/[region]/preorders/[set]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /image: `\$\{SITE_URL\}\$\{preorderOgPath\(set\.slug\)\}`/);
});
