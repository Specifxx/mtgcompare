// The product share card with the product's own photo (owner, 2026-12-09: Reddit link thumbnails must show the product).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "jpeg-js";
import React from "react";
import { drawablePhoto } from "../src/lib/images";
import { photoCard, plateData, plateUrl } from "../src/lib/og/photo-card";

// tsx compiles the card's JSX to React.createElement (Next uses the automatic runtime).
(globalThis as { React?: unknown }).React = React;

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");

test("the plate asks for a rendition big enough and only draws PNG or JPEG", async () => {
  assert.equal(plateUrl("https://tcgplayer-cdn.tcgplayer.com/product/704190_in_200x200.jpg"), "https://tcgplayer-cdn.tcgplayer.com/product/704190_in_1000x1000.jpg");
  assert.equal(plateUrl("https://cdn.shopify.com/s/files/1/x.jpg?v=1"), "https://cdn.shopify.com/s/files/1/x.jpg?v=1&width=700");
  assert.equal(drawablePhoto("https://tcgplayer-cdn.tcgplayer.com/product/1_in_1000x1000.jpg"), true);
  assert.equal(drawablePhoto("https://cdn.shopify.com/s/files/1/x.png?v=2"), true);
  assert.equal(drawablePhoto("https://cdn.shopify.com/s/files/1/x.webp?v=2"), false);
  assert.equal(drawablePhoto("https://cdn.shopify.com/s/files/1/x.avif"), false);
  assert.equal(drawablePhoto(null), false);
  assert.equal(await plateData(null), null);
  assert.equal(await plateData("http://insecure.example/x.jpg"), null);
});

test("the photo card draws a 1200x630 JPEG, and says no when its photo cannot be drawn", async () => {
  // A 1x1 white PNG.
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
  const card = { name: "Test Booster Box", best: { price: "$1.00", store: "A Store" }, compared: "3 US stores in stock", chips: ["Checked daily"] };
  const res = await photoCard({ photo, ...card });
  assert.equal(res.headers.get("content-type"), "image/jpeg");
  const got = decode(Buffer.from(await res.arrayBuffer()), { useTArray: true });
  assert.deepEqual([got.width, got.height], [1200, 630]);
  await assert.rejects(photoCard({ photo: "data:image/png;base64,AAAA", ...card }));
});

test("the share card's price is the cheapest in-stock store, never a marketplace, eBay or Amazon", () => {
  const route = read("src/app/og/p/[region]/[slug]/route.tsx");
  assert.match(route, /p\.offers\.filter\(\(o\) => !o\.marketplace && offerStock\(o\) === "open"\)/);
  assert.match(route, /const cheapest = open\./);
  assert.doesNotMatch(route, /amazon|ebay/i);
  assert.match(route, /export const dynamic = "force-dynamic";/);
  assert.match(route, /Vercel-CDN-Cache-Control/);
  // A photo that failed is never held for the day (Reddit freezes the first thumbnail it gets).
  assert.match(route, /const MISSED = "public, s-maxage=60";/);
  assert.match(route, /const missed = !!p && drawablePhoto\(p\.imageUrl\) && !shown;/);
  assert.match(route, /"Vercel-CDN-Cache-Control", missed \? MISSED : CDN/);
  const page = read("src/app/[region]/p/[slug]/page.tsx");
  assert.match(page, /gap \|\| drawablePhoto\(p\.imageUrl\)/);
});
