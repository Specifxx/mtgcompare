// The test kit's tt1 (lib/xp.ts, owner 2026-12-18: "how do we boost our tcgplayer revenue … do some A/B tests starting immediately"):
// a product tile carries one small paid line under its "View deals" button, "or TCGplayer US$… ↗ · Ad", straight to TCGplayer's own
// listing of that product. The tile's price, badge, order and button never change; TCGplayer is never called the cheapest. The pack
// (`slug → [cents, id]`) is what /api/tile-tcg sends: a TCGplayer product URL is stored as its id alone, anything else whole. Pure.
export type TileTcgPack = Record<string, [number, string]>;

const PRODUCT_URL = /^https:\/\/www\.tcgplayer\.com\/product\/(\d+)(?:[/?#]|$)/i;

export function packTileTcg(rows: readonly { slug: string; priceCents: number; url: string }[]): TileTcgPack {
  const out: TileTcgPack = {};
  for (const r of rows) {
    if (!(r.priceCents > 0)) continue;
    const held = out[r.slug];
    if (held && held[0] <= r.priceCents) continue;
    const m = PRODUCT_URL.exec(r.url);
    out[r.slug] = [r.priceCents, m ? m[1] : r.url];
  }
  return out;
}

/** The TCGplayer page an entry names (before the affiliate wrap), or null for anything that is not an https tcgplayer.com URL. */
export function tileTcgUrl(ref: string): string | null {
  if (/^\d+$/.test(ref)) return `https://www.tcgplayer.com/product/${ref}`;
  try {
    const u = new URL(ref);
    return u.protocol === "https:" && /(?:^|\.)tcgplayer\.com$/i.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}
