import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_BY_SLUG } from "../src/content/guides";
import { GUIDE_PHOTOS, guidePhotoUrls } from "../src/content/guides/photos";

const products = JSON.parse(readFileSync(new URL("../data/public/products.json", import.meta.url), "utf8")) as { imageUrl: string | null }[];

test("guide thumbnails: every photo entry is a real guide and a TCGplayer product we list", () => {
  for (const [slug, ids] of Object.entries(GUIDE_PHOTOS)) {
    assert.ok(GUIDE_BY_SLUG.has?.(slug) ?? (GUIDE_BY_SLUG as unknown as Record<string, unknown>)[slug], `${slug} is a guide`);
    assert.ok(ids.length >= 1 && ids.length <= 3, slug);
    for (const id of ids) assert.ok(products.some((p) => p.imageUrl?.includes(`/product/${id}_`)), `${slug}: product ${id} exists`);
  }
  assert.match(guidePhotoUrls("mtg-jumpstart-box-prices")[0], /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_in_1000x1000\.jpg$/);
});
