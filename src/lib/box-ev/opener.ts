// The pack opener's data (box-worth page, /api/opener): one booster of a set whose odds we have (src/content/box-odds), its real cards
// and TCGplayer's US$ market prices, from the same resolved odds as the page's own sums (lib/box-ev/model.ts). Server only.
import { BOX_ODDS_BY_CODE } from "@/content/box-odds";
import { readSet } from "../cards";
import { SET_BY_CODE } from "../sets";
import { resolveSetBoxes } from "./load";
import type { PackData } from "./rip";
import type { BoxKind } from "./types";
import { pullName } from "./view";

export function packData(setCode: string | null | undefined, kind: BoxKind): PackData | null {
  const odds = setCode ? BOX_ODDS_BY_CODE.get(setCode) : undefined;
  const set = setCode ? SET_BY_CODE.get(setCode) : undefined;
  const b = odds && set ? resolveSetBoxes(odds)?.boxes[kind] : undefined;
  if (!b || !set) return null;
  const ids = new Map<string, Map<string, number>>();
  const idOf = (g: string, s: string): number => {
    let m = ids.get(g);
    if (!m) ids.set(g, (m = new Map(readSet(g).map((c) => [c.s, c.id]))));
    return m.get(s) ?? 0;
  };
  const at = new Map<string, number>();
  const cards: PackData["cards"] = [];
  const slots = b.slots.map((s) => ({
    label: s.label,
    count: s.count,
    // As the average counts them: an unpriced card is left out of its line, a line at zero is left to the slot's remainder.
    outcomes: s.outcomes
      .map((o) => ({
        label: o.label,
        p: o.p,
        foil: o.foil,
        cards: o.cards.filter((c): c is typeof c & { v: number } => c.v != null).map((c): [number, number] => {
          const path = `${c.g}/${c.s}`;
          let i = at.get(path);
          if (i == null) {
            at.set(path, (i = cards.length));
            cards.push([idOf(c.g, c.s), pullName(c.n), path]);
          }
          return [i, c.v];
        }),
      }))
      .filter((o) => o.p > 0 && o.cards.length > 0),
  }));
  return cards.length ? { kind, setName: set.name, packs: b.packs, cards, slots } : null;
}
