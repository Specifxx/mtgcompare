// SINGLES IN THE ADS (owner, 2026-12-19: "we need some popular single cards in the ad listings … It should be a 1:2 split between
// singles:sealed on the ads"). Replaces the sealed-only rule of 2026-12-08 for the TCGplayer ad tiles (side rails, phone strips,
// the takeover pop-up, the deals bubble, the landing banners and the in-page strips): the order runs sealed, CARD, sealed, sealed,
// CARD, sealed … so any run of three tiles holds two sealed products and one card, the lead tile stays the most popular sealed
// product, and a short row (five rail tiles, eight in a strip) gets its full share (2 of 5, 3 of 8).
//
//   • Which cards: the chase cards of the sets whose sealed product is most popular right now (the rails' own popularity order),
//     taken round-robin (the dearest card of the hottest set, then of the next set …), so no one set fills the row. US$10 to US$500
//     at TCGplayer's market price (recent sales, never an ask): cheaper cards earn nothing, dearer ones nobody buys from an ad.
//     One printing per card name and set ("Traveling Chocobo" in four ink colours shows once).
//   • Each card links to its TCGplayer product page through Impact, and its clicks read on their own: the tile's placement gets
//     a "-single" twin (lib/affiliate.ts tilePlacement), so the sharedid and the buy_click event say it was a card.
//   • The eBay strips stay sealed: the eBay feeds hold no single-card listings, and adding them would cost eBay calls.
//
// Pure: no React, no fetch, no file reads, so the rules are tested (tests/ad-singles.test.ts). The SAME file on DexCompare and MTG Compare.

/** One tile in SINGLE_EVERY is a single (the 2nd, 5th, 8th …): 1 single to 2 sealed. */
export const SINGLE_EVERY = 3;
/** TCGplayer market price floor and ceiling of an ad single, US cents. */
export const SINGLE_MIN_CENTS = 1000;
export const SINGLE_MAX_CENTS = 50000;
/** How many singles the layouts prepare: enough for the deepest surface (the takeover's pool). */
export const SINGLE_POOL = 24;

export interface SingleCard {
  /** TCGplayer product id. */
  id: number;
  name: string;
  /** TCGplayer market price, US cents. */
  cents: number;
  /** Our set slug. */
  set: string;
}

export const isSingle = (t: { kind?: string } | null | undefined): boolean => t?.kind === "single";

/** The card's name without its printing notes: "Traveling Chocobo (Borderless) (Neon Ink Pink)" → "traveling chocobo". */
export function baseName(name: string): string {
  return name.replace(/\s*[([].*$/, "").trim().toLowerCase();
}

/**
 * Sealed and singles in the 1:2 order: positions 2, 5, 8 … (1-based) are singles, the rest sealed, each list in its own order.
 * Out of singles: sealed only from there. Out of sealed: it stops, so singles never outnumber the split. At most `take`. Pure.
 */
export function mixSingles<T>(sealed: readonly T[], singles: readonly T[], take = Infinity): T[] {
  const out: T[] = [];
  let s = 0;
  let c = 0;
  while (out.length < take) {
    const cardTurn = out.length % SINGLE_EVERY === 1;
    if (cardTurn && c < singles.length) out.push(singles[c++]);
    else if (s < sealed.length) out.push(sealed[s++]);
    else break;
  }
  return out;
}

/** Re-deals a mixed list after the sealed part was reordered (a set page pins its own case and box): `order` sorts the sealed
 *  tiles, `cards` the singles; then the 1:2 order again. Pure. */
export function remix<T extends { kind?: string }>(tiles: readonly T[], order: (sealed: T[]) => T[] = (x) => x, cards: (singles: T[]) => T[] = (x) => x, take = Infinity): T[] {
  return mixSingles(order(tiles.filter((t) => !isSingle(t))), cards(tiles.filter(isSingle)), take);
}

/** One tile per product (its slug), the first kept. Pure. */
export function uniqueTiles<T extends { slug: string }>(tiles: readonly T[]): T[] {
  const seen = new Set<string>();
  return tiles.filter((t) => !seen.has(t.slug) && !!seen.add(t.slug));
}

/** A set's own singles first (a set or product page), the rest after, each in their order. Pure. */
export function ownSetFirst<T extends { set?: string; setSlug?: string }>(singles: readonly T[], set: string | null | undefined): T[] {
  if (!set) return [...singles];
  const mine = (t: T) => (t.set ?? t.setSlug) === set;
  return [...singles.filter(mine), ...singles.filter((t) => !mine(t))];
}

/**
 * The hottest singles: `sets` in popularity order (the rails' sealed sets first, then the newest), `cardsOf(set)` each set's chase
 * cards dearest first; round-robin across the sets, inside the price band, one printing per name and set, no card twice. Pure.
 */
export function pickSingles(sets: readonly string[], cardsOf: (set: string) => readonly SingleCard[], take = SINGLE_POOL): SingleCard[] {
  const queues = [...new Set(sets)]
    .map((set) => {
      const names = new Set<string>();
      return cardsOf(set).filter((c) => {
        if (!(c.cents >= SINGLE_MIN_CENTS && c.cents <= SINGLE_MAX_CENTS) || !c.id) return false;
        const b = baseName(c.name);
        if (names.has(b)) return false;
        names.add(b);
        return true;
      });
    })
    .filter((q) => q.length > 0);
  const out: SingleCard[] = [];
  const ids = new Set<number>();
  for (let round = 0; out.length < take && queues.some((q) => q.length > round); round++) {
    for (const q of queues) {
      const c = q[round];
      if (!c || ids.has(c.id)) continue;
      ids.add(c.id);
      out.push(c);
      if (out.length >= take) break;
    }
  }
  return out;
}

/** A single card's tile key ("card-<TCGplayer id>"): never a product slug, which never starts with "card-<digits>". */
export const singleSlug = (id: number) => `card-${Number(id)}`;
export const isSingleSlug = (slug: string | null | undefined): boolean => /^card-\d+$/.test(slug ?? "");

/** The card's TCGplayer pages: its product page and its photo on TCGplayer's CDN (lib/images.ts thumb resizes it). */
export const singleUrl = (id: number) => `https://www.tcgplayer.com/product/${Number(id)}`;
export const singleImage = (id: number) => `https://tcgplayer-cdn.tcgplayer.com/product/${Number(id)}_in_1000x1000.jpg`;
