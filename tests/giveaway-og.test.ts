// The giveaway's share card (owner, 2026-12-17: a better link thumbnail for Reddit and Discord).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "jpeg-js";
import React from "react";
import { giveawayCard } from "../src/lib/og/giveaway-card";

(globalThis as { React?: unknown }).React = React;
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const PHOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";

for (const photo of [PHOTO, null]) {
  test(`the giveaway card draws a 1200x630 JPEG ${photo ? "with" : "without"} the prize photo`, async () => {
    const res = await giveawayCard({ photo, prize: "Birds of Paradise (Ravnica Remastered)", closes: "Closes 14 February 2027" });
    const got = decode(Buffer.from(await res.arrayBuffer()), { useTArray: true });
    assert.deepEqual([got.width, got.height], [1200, 630]);
  });
}

test("/giveaway's og:image is the giveaway card, and the route holds a missed photo one minute", () => {
  const page = read("src/app/(site)/giveaway/page.tsx");
  assert.match(page, /ogCardImage\("\/og\/giveaway"/);
  const route = read("src/app/og/giveaway/route.tsx");
  assert.match(route, /MISSED = "public, s-maxage=60"/);
  assert.doesNotMatch(route, /cookies|headers\(\)/);
});
