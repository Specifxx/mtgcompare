// "Is the price we show still the store's price?" (Reddit feedback, 2026-12-21: "$94 became $108", "couldn't find the advertised Star
// Trek box", "cheap stock had sold"). Before a price is quoted outside the site (a Reddit post, a deals roundup), scripts/
// verify-cheapest.ts re-reads the cheapest offers' own product pages and this module judges each one. Pure: no fetching here, so
// tests/verify-offer.test.ts pins every verdict. It never changes stored data; the next import does that.

/** Shopify's public product JSON (`/products/<handle>.js`): prices are in cents, `available` per variant. */
export interface ShopifyProductJs {
  title?: string;
  available?: boolean;
  variants?: { id?: number; price?: number | string; available?: boolean; title?: string }[];
}

export type LiveVerdict =
  | { state: "match"; liveCents: number }
  | { state: "price-changed"; liveCents: number }
  | { state: "sold-out"; liveCents: number | null }
  | { state: "gone" }
  | { state: "unchecked"; why: string };

/** The `?variant=` id on a stored Shopify link, if any. */
export function variantIdOf(url: string): number | null {
  try {
    const v = new URL(url).searchParams.get("variant");
    return v && /^\d+$/.test(v) ? Number(v) : null;
  } catch {
    return null;
  }
}

/** The product JSON address for a Shopify product link ("…/products/<handle>.js"), or null when the link is not one. */
export function shopifyJsUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/^(.*\/products\/[^/?#]+?)(?:\.js|\.json)?\/?$/);
    return m ? `${u.origin}${m[1]}.js` : null;
  } catch {
    return null;
  }
}

function toCents(p: number | string | undefined): number | null {
  if (p == null) return null;
  const n = typeof p === "string" ? Number(p) * (p.includes(".") ? 100 : 1) : p;
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Judge one stored offer against its live product JSON. `js` null = the page answered 404/410 (gone). A price within `toleranceCents`
 * (default 1 cent, for rounding) is a match. The variant is the stored link's `?variant=`; without one, the cheapest available variant
 * (as the importer picked it), else the cheapest.
 */
export function judgeLive(offer: { priceCents: number; url: string }, js: ShopifyProductJs | null, toleranceCents = 1): LiveVerdict {
  if (js === null) return { state: "gone" };
  const variants = (js.variants ?? []).map((v) => ({ id: v.id ?? null, cents: toCents(v.price), available: v.available !== false && js.available !== false }));
  if (!variants.length) return { state: "unchecked", why: "no variants in the product JSON" };
  const wanted = variantIdOf(offer.url);
  const byId = wanted != null ? variants.find((v) => v.id === wanted) : undefined;
  const open = variants.filter((v) => v.available);
  const pool = byId ? [byId] : open.length ? open : variants;
  const pick = pool.filter((v) => v.cents != null).sort((a, b) => a.cents! - b.cents!)[0];
  if (!pick || pick.cents == null) return { state: "unchecked", why: "no price in the product JSON" };
  if (!pick.available) return { state: "sold-out", liveCents: pick.cents };
  return Math.abs(pick.cents - offer.priceCents) <= toleranceCents ? { state: "match", liveCents: pick.cents } : { state: "price-changed", liveCents: pick.cents };
}

/** One line of the report, for people: "matches the store", "store now asks $108.00", "sold out at the store", … */
export function verdictText(v: LiveVerdict, money: (c: number) => string): string {
  switch (v.state) {
    case "match":
      return "matches the store";
    case "price-changed":
      return `store now asks ${money(v.liveCents)}`;
    case "sold-out":
      return "sold out at the store";
    case "gone":
      return "product page gone (404)";
    default:
      return `not checked: ${v.why}`;
  }
}

/** Safe to quote: an offer the store's own page confirms, in stock, at our price. */
export function quotable(v: LiveVerdict): boolean {
  return v.state === "match";
}
