// What a pre-order page's link picture shows on its right (app/og/preorders/[set]/route.tsx): up to four of the set's products, in
// TCGplayer's photos. A set gets them by itself, as it gets its page (lib/preorder-guides.ts, blankGuide).
import type { Photo } from "./og/trim";

/** The pre-order page's og:image path. */
export const preorderOgPath = (slug: string) => `/og/preorders/${slug}`;

/** The products it shows first, then whatever else the set has, the most widely sold first. */
const FIRST = ["Play Booster Box", "Collector Booster Box", "Bundle", "Play Booster Pack", "Collector Booster Pack", "Commander Deck"];

export interface SetPhoto {
  productType: string;
  imageUrl: string | null;
  listedStores: number;
}

/**
 * The photos to ask for, the front one first, one a product type. TCGplayer's only: for a set that is not out yet a shop's photo can be a
 * stand-in. Two more than there are places, for a photo that does not come.
 */
export function preorderPhotoUrls(products: readonly SetPhoto[]): string[] {
  const rank = (p: SetPhoto) => (FIRST.includes(p.productType) ? FIRST.indexOf(p.productType) : FIRST.length);
  const byType = new Map<string, string>();
  for (const p of [...products].sort((a, b) => rank(a) - rank(b) || b.listedStores - a.listedStores)) {
    if (!/tcgplayer-cdn\.tcgplayer\.com\/product\//.test(p.imageUrl ?? "") || p.productType.endsWith(" Case") || byType.has(p.productType)) continue;
    byType.set(p.productType, p.imageUrl!);
  }
  return [...byType.values()].slice(0, PLACES.length + 2);
}

/** The space the products stand in, and the place each takes: a frame that its photo is fitted into, and its turn in degrees. */
export const SPACE = { width: 540, height: 630 };
const PLACES = [
  { left: 45, top: 305, width: 312, height: 250, turn: 0, layer: 3 },
  { left: 25, top: 85, width: 278, height: 232, turn: -5, layer: 1 },
  { left: 285, top: 105, width: 225, height: 180, turn: 5, layer: 2 },
  { left: 356, top: 292, width: 146, height: 262, turn: 8, layer: 4 },
];

/** Each photo in its place, the ones behind first, the group in the middle of its space however many there are. */
export function placed(photos: readonly Photo[]) {
  const fitted = photos.slice(0, PLACES.length).map(({ src, width: w, height: h }, i) => {
    const { left, top, width, height, turn, layer } = PLACES[i];
    const scale = Math.min(width / w, height / h);
    return { src, width: w * scale, height: h * scale, left: left + (width - w * scale) / 2, top: top + (height - h * scale) / 2, turn, layer };
  });
  const shift = (SPACE.width - Math.min(...fitted.map((p) => p.left)) - Math.max(...fitted.map((p) => p.left + p.width))) / 2;
  return fitted.map((p) => ({ ...p, left: p.left + shift })).sort((a, b) => a.layer - b.layer);
}
