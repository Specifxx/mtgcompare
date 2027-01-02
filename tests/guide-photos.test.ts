import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GUIDE_BY_SLUG } from "../src/content/guides";
import { GUIDES } from "../src/content/guides";
import { COUNTRY_GUIDE } from "../src/content/guides/country-prices";
import { POSTS } from "../src/lib/blog";
import { GUIDE_PHOTOS, POST_PHOTOS, guidePhotoUrls, photoOg } from "../src/content/guides/photos";

const products = JSON.parse(readFileSync(new URL("../data/public/products.json", import.meta.url), "utf8")) as { imageUrl: string | null }[];
// A card gallery's photos are the set's own cards (data/launch, lib/launch-cards.ts).
const cards = new Set<number | null>((JSON.parse(readFileSync(new URL("../data/launch/nauctis.json", import.meta.url), "utf8")) as { cards: { tcg: number | null }[] }).cards.map((c) => c.tcg));
// The collector guides are about single cards: a photo may be a card of Unlimited Edition, from our own card files.
for (const c of (JSON.parse(readFileSync(new URL("../data/cards/sets/unlimited-edition.json", import.meta.url), "utf8")) as { cards: { id: number }[] }).cards) cards.add(c.id);

test("guide thumbnails: every photo entry is a real guide and a TCGplayer product we list", () => {
  for (const [slug, ids] of Object.entries(GUIDE_PHOTOS)) {
    assert.ok(slug === COUNTRY_GUIDE.slug || (GUIDE_BY_SLUG.has?.(slug) ?? (GUIDE_BY_SLUG as unknown as Record<string, unknown>)[slug]), `${slug} is a guide`);
    assert.ok(ids.length >= 1 && ids.length <= 3, slug);
    for (const id of ids) assert.ok(products.some((p) => p.imageUrl?.includes(`/product/${id}_`)) || cards.has(id), `${slug}: product ${id} exists`);
  }
  assert.match(guidePhotoUrls("mtg-jumpstart-box-prices")[0], /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_in_1000x1000\.jpg$/);
});

// Owner, 2026-12-18: "make sure all the guides we output have an image thumbnail of an actual product or card ... a requirement
// for any guide or blog we write in the future". A new guide or post without real product photos fails here.
test("guide thumbnails: EVERY guide and blog post has real product photos we list, and its link preview is one", () => {
  const has = (id: number) => products.some((p) => p.imageUrl?.includes(`/product/${id}_`));
  for (const slug of [...GUIDES.map((g) => g.slug), COUNTRY_GUIDE.slug]) {
    assert.ok((GUIDE_PHOTOS[slug] ?? []).length > 0, `guide ${slug}: add one to three product photos to src/content/guides/photos.ts`);
    assert.match(photoOg(slug, slug)?.url ?? "", /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_in_1000x1000\.jpg$/, slug);
  }
  for (const p of POSTS) {
    const ids = POST_PHOTOS[p.slug] ?? [];
    assert.ok(ids.length >= 1 && ids.length <= 3, `post ${p.slug}: add one to three product photos to POST_PHOTOS`);
    for (const id of ids) assert.ok(has(id), `post ${p.slug}: product ${id} exists`);
    assert.ok(photoOg(p.slug, p.title, "post"), p.slug);
  }
});
