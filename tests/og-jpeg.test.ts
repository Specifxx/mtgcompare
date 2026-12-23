// Link pictures with product photos go out as JPEGs (lib/og/jpeg.ts): next/og writes PNG only, a PNG of photos weighs up to 670 KB, and
// WhatsApp asks for less than 600 KB.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { decode } from "jpeg-js";
import { ImageResponse } from "next/og";
import { createElement } from "react";
import { asJpeg } from "../src/lib/og/jpeg";

test("a drawing comes out as a JPEG in the colours it was drawn in, under its own headers", async () => {
  const half = (background: string) => createElement("div", { style: { display: "flex", width: 600, height: 630, background } });
  const drawn = new ImageResponse(createElement("div", { style: { display: "flex", width: "100%", height: "100%" } }, half("#7a2ec4"), half("#f6f6f3")), {
    width: 1200,
    height: 630,
    headers: { "Vercel-CDN-Cache-Control": "public, s-maxage=86400" },
  });
  const res = await asJpeg(drawn);
  assert.equal(res.headers.get("content-type"), "image/jpeg");
  assert.equal(res.headers.get("vercel-cdn-cache-control"), "public, s-maxage=86400");
  const got = decode(Buffer.from(await res.arrayBuffer()), { useTArray: true });
  assert.deepEqual([got.width, got.height], [1200, 630]);
  const at = (x: number) => [...got.data.subarray((300 * 1200 + x) * 4, (300 * 1200 + x) * 4 + 3)];
  for (const [x, want] of [[200, [122, 46, 196]], [1000, [246, 246, 243]]] as const) assert.ok(at(x).every((v, i) => Math.abs(v - want[i]) <= 3), `${x}: ${at(x)}`);
});

test("every drawing with a photo in it goes out as a JPEG", () => {
  const files = (readdirSync("src", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join("src", f));
  let photos = 0;
  for (const f of files) {
    const code = readFileSync(f, "utf8");
    if (!code.includes("new ImageResponse(") || !/<img\s[^>]*src=/.test(code)) continue;
    assert.ok(code.includes("asJpeg(new ImageResponse("), f);
    photos++;
  }
  assert.ok(photos >= 4, `only ${photos} found`);
});
