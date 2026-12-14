// The pack opener's shapes and its one draw (test p1; lib/box-ev/opener.ts builds the view on the server). Pure: no file reads, so
// the browser and the tests run the same code.

import type { BoxKind } from "./types";

export interface OpenerCard {
  /** Name, only for a card worth US$1 or more ("" otherwise). */
  n: string;
  /** US cents, TCGplayer market price for the outcome's finish. */
  v: number;
  /** TCGplayer product id (picture), only with a name. */
  i?: number;
  /** Foil in this outcome. */
  f?: 1;
}

export interface OpenerOutcome {
  /** Probability in the slot, 0..1. */
  p: number;
  /** What a cheap card of this outcome is called on its face ("Common", "Rare", "Klingon frame uncommon"). */
  k: string;
  cards: OpenerCard[];
}

export interface OpenerSlot {
  count: number;
  outcomes: OpenerOutcome[];
}

export interface OpenerView {
  kind: BoxKind;
  setName: string;
  /** Packs in a box of this kind (for "a box is N of these"). */
  packs: number;
  /** The average pack (US cents, every card counted), worked out by the same model as the box-worth page. */
  avgPack: number;
  slots: OpenerSlot[];
}

export interface Pulled extends OpenerCard {
  /** The outcome's name, the face of a card without a name. */
  k: string;
}

/** One booster: per slot, `count` draws; an outcome by its probability, a card uniformly inside it. Pure but for `r`. */
export function drawPack(v: OpenerView, r: () => number = Math.random): Pulled[] {
  const out: Pulled[] = [];
  for (const s of v.slots) {
    for (let i = 0; i < s.count; i++) {
      const x = r();
      let acc = 0;
      const o = s.outcomes.find((oc) => (acc += oc.p) > x);
      if (!o) {
        out.push({ n: "", v: 0, k: "A card we can't price" });
        continue;
      }
      const c = o.cards[Math.floor(r() * o.cards.length)];
      out.push({ ...c, k: o.k });
    }
  }
  return out.sort((a, b) => a.v - b.v);
}
