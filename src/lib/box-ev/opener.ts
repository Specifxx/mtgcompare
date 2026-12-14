// The pack opener (the test kit's p1, 15-29 Dec 2026; owner, 2026-12-14: "be bold and try new things, new formats"): ONE virtual
// booster opened on the product page of a Play or Collector booster product of a set whose odds we have (src/content/box-odds),
// drawn from the same published odds and TCGplayer US$ market prices as the box-worth page (lib/box-ev/model.ts). Server only.
//
// What travels to the browser is small on purpose: per slot, its outcomes' probabilities and their PRICED cards. A card worth US$1
// or more, and every rare or mythic, carries its name and TCGplayer product id (for its picture); a cheaper card carries only its price and is drawn as the
// slot's own kind ("Common"), because nobody opens a pack to look at a 12-cent common's name. An unpriced card is left out of its
// outcome, as the average does; an outcome counted at zero (under 1%, or a sheet we can't single out) is left as the remainder of
// the slot, drawn as "a card we can't price".
import { BOX_ODDS_BY_CODE } from "@/content/box-odds";
import { readSet, type CardRow } from "../cards";
import { SET_BY_CODE } from "../sets";
import { resolveSetBoxes } from "./load";
import { packEv } from "./model";
import type { BoxKind } from "./types";
import { pullName } from "./view";
import type { OpenerSlot, OpenerView } from "./draw";

export type { OpenerCard, OpenerOutcome, OpenerSlot, OpenerView } from "./draw";

const NAMED_FROM = 100;

/** The opener's booster kind for a product type, or null when the product is not a Play or Collector booster product. */
export function openerKind(productType: string): BoxKind | null {
  if (/^Play Booster (Box|Pack|Box Case)$/.test(productType)) return "play";
  if (/^Collector Booster (Box|Pack|Box Case)$/.test(productType)) return "collector";
  return null;
}

export function openerView(setCode: string | null | undefined, productType: string): OpenerView | null {
  const kind = openerKind(productType);
  const odds = setCode ? BOX_ODDS_BY_CODE.get(setCode) : undefined;
  const set = setCode ? SET_BY_CODE.get(setCode) : undefined;
  if (!kind || !odds || !set) return null;
  const resolved = resolveSetBoxes(odds);
  const b = resolved?.boxes[kind];
  if (!b) return null;
  const memo = new Map<string, Map<string, CardRow>>();
  const row = (g: string, s: string): CardRow | undefined => {
    let m = memo.get(g);
    if (!m) {
      m = new Map(readSet(g).map((c) => [c.s, c]));
      memo.set(g, m);
    }
    return m.get(s);
  };
  const slots: OpenerSlot[] = b.slots.map((s) => ({
    count: s.count,
    outcomes: s.outcomes
      .filter((o) => o.p > 0)
      .map((o) => {
        // A rare or mythic is the pack's moment even when it is cheap: it keeps its name and picture.
        const named = /rare|mythic/i.test(o.label);
        return {
          p: o.p,
          k: o.label,
          cards: o.cards
            .filter((c): c is typeof c & { v: number } => c.v != null)
            .map((c) => {
              if (c.v < NAMED_FROM && !named) return { n: "", v: c.v };
              const id = row(c.g, c.s)?.id;
              return {
                n: pullName(c.n),
                v: c.v,
                ...(id ? { i: id } : {}),
                ...(o.foil ? { f: 1 as const } : {}),
              };
            }),
        };
      })
      .filter((o) => o.cards.length > 0),
  }));
  if (!slots.some((s) => s.outcomes.length)) return null;
  return {
    kind,
    setName: set.name,
    packs: b.packs,
    avgPack: Math.round(packEv(b, 0)),
    slots,
  };
}
