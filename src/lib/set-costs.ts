// What one of every card in a Magic set costs, set against set (2027-01-02). "Plain" is the ordinary printing: TCGplayer writes every
// special one (borderless, showcase, extended art, a numbered basic land) in brackets after the name, so a name without brackets is the plain
// card. Each card counts once, in its cheapest finish, at TCGplayer's US market price. Main sets only: Commander-only, Jumpstart and
// tiny sets are not sets people open packs to finish. Read from data/cards; nothing is guessed for a card with no price.
import { cardPath, readSet, readSets, CARDS_HUB } from "./cards";

export interface SetCost {
  slug: string;
  name: string;
  released: string;
  /** Plain cards with a price, and one of each, US cents. */
  cards: number;
  plain: number;
  /** One of every card TCGplayer prices in the set, special versions too, US cents. */
  all: number;
  /** How much of the plain total its five dearest cards are, whole percent. */
  topShare: number;
  /** The dearest plain card. */
  top: { name: string; cents: number; href: string };
}
const NOT_MAIN = /jumpstart|commander|fallout|doctor who|aftermath|assassin/i;
const MIN_CARDS = 150;

/** Cheapest complete set first. `from` and `today` are YYYY-MM-DD; a set not out yet is left out. */
export function setCosts(from: string, today: string): SetCost[] {
  return readSets()
    .sets.flatMap((s): SetCost[] => {
      if (!s.sealed || !s.released || s.released < from || s.released > today || NOT_MAIN.test(s.name)) return [];
      const low = readSet(s.slug).flatMap((c) => {
        const v = c.p.filter((x): x is number => x != null && x > 0);
        return v.length ? [{ c, v: Math.min(...v) }] : [];
      });
      const plain = low.filter(({ c }) => c.r != null && "CURM".includes(c.r) && !c.n.includes("(")).sort((a, b) => b.v - a.v);
      if (plain.length < MIN_CARDS) return [];
      const sum = (xs: readonly { v: number }[]) => xs.reduce((a, x) => a + x.v, 0);
      const total = sum(plain);
      return [
        {
          slug: s.slug,
          name: s.name.replace(/^Universes Beyond: /, "").replace("FINAL FANTASY", "Final Fantasy"),
          released: s.released,
          cards: plain.length,
          plain: total,
          all: sum(low),
          topShare: Math.round((sum(plain.slice(0, 5)) / total) * 100),
          top: { name: plain[0].c.n, cents: plain[0].v, href: cardPath(s.slug, plain[0].c.s) },
        },
      ];
    })
    .sort((a, b) => a.plain - b.plain);
}
export const setCostHref = (slug: string) => `${CARDS_HUB}/${slug}`;
