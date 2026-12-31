// A booster in the shape the shared pack opener and its "Edit values" sheet read (components/rip). Pure: no file reads.
//
// The box-worth sums and the opener on the same page build the SAME source (same id, pools and slots), so a visitor's own odds, packs
// and price are one set of numbers for both. Ours are Wizards' published odds, exactly as lib/box-ev/model.ts counts them: whatever a
// slot's lines leave over ("less than 1%", cards we can't single out) is a card worth nothing.
import { applied, copies, type Edits, type RipCard, type RipSlot, type RipSource } from "@/components/rip/kit";
import { KIND_LABEL, type BoxView } from "./shared";
import type { BoxKind } from "./types";

/** What /api/opener/<set>/<kind> sends: every card once, then the slots with their outcomes. */
export interface PackData {
  kind: BoxKind;
  setName: string;
  packs: number;
  /** TCGplayer product id (0 without one), name, card page path under /card-prices. */
  cards: [number, string, string][];
  /** Outcomes with a priced card only. `cards`: [index into `cards`, US cents]. */
  slots: { label: string; count: number; outcomes: { label: string; p: number; foil: boolean; cards: [number, number][] }[] }[];
}

interface Line {
  label: string;
  p: number;
  foil: boolean;
  cards: RipCard[];
}

/** The cards of a slot nobody can price. The "-" keeps it out of the odds a visitor can type (kit.ts). */
const REST = "-rest";

/** One pool per line of odds. Two slots that can hold the very same cards share one ("Rare" in the rare slot and the wildcard). */
function poolKeys(slots: { label: string; outcomes: Line[] }[]): string[][] {
  const seen = new Map<string, string>();
  return slots.map((s) => {
    const here = new Set<string>();
    return s.outcomes.map((o) => {
      const sig = `${o.cards.length}:${o.cards.reduce((t, c) => t + c.cents, 0)}`;
      let k = `${o.label}${o.foil ? " *" : ""}`;
      for (let n = 0; here.has(k) || (seen.has(k) && seen.get(k) !== sig); n++) k = `${o.label}${o.foil ? " *" : ""}, ${s.label}${n || ""}`;
      seen.set(k, sig);
      here.add(k);
      return k;
    });
  });
}

/** Wrapper colours, one pair per set. Our own design: never Wizards' art. */
const LOOKS: [string, string][] = [
  ["#4b2a8c", "#e0b457"],
  ["#0f5a6b", "#f0c66b"],
  ["#8a2f2a", "#f3b562"],
  ["#1f3f8f", "#8fd3ea"],
  ["#24613a", "#d8d36a"],
  ["#5a1f55", "#f09bb6"],
];

export const MTG_ODDS_SOURCE = "Ours are Wizards' published odds; its \"less than 1%\" lines count as nothing.";

function build(setSlug: string, setName: string, kind: BoxKind, packs: number, price: number | null, slots: { label: string; count: number; outcomes: Line[] }[]) {
  const keys = poolKeys(slots);
  const pools: RipSource["pools"] = {};
  const out: RipSlot[] = [];
  slots.forEach((s, i) => {
    s.outcomes.forEach((o, j) => (pools[keys[i][j]] ??= { label: keys[i][j].replace(" *", ""), foil: o.foil, plain: !/rare|mythic/i.test(o.label), cards: o.cards }));
    const left = 1 - s.outcomes.reduce((t, o) => t + o.p, 0);
    const picks = s.outcomes.map((o, j) => ({ pool: keys[i][j], w: o.p }));
    if (left > 1e-6) {
      pools[REST] ??= { label: "A card we can't price", plain: true, cards: [{ id: "rest", name: "", cents: 0 }] };
      picks.push({ pool: REST, w: left });
    }
    for (let n = 0; n < s.count; n++) out.push({ label: s.label, picks: picks.map((p) => ({ ...p })) });
  });
  const look = LOOKS[[...setSlug].reduce((t, c) => t + c.charCodeAt(0), 0) % LOOKS.length];
  const src: RipSource = {
    id: `mtg:${setSlug}:${kind}`,
    game: "Magic: The Gathering",
    set: setName,
    look: kind === "collector" ? ["#16151c", look[1]] : look,
    brand: { back: ["MTG", "Compare"], site: "mtgcompare.app" },
    pools,
    slots: out,
    products: [{ key: "box", name: KIND_LABEL[kind], unit: "box", packs, price }],
  };
  return { src, keys };
}

/** The opener's source: real cards. */
export function packSource(setSlug: string, d: PackData, price: number | null): RipSource {
  return build(
    setSlug, d.setName, d.kind, d.packs, price,
    d.slots.map((s) => ({
      ...s,
      outcomes: s.outcomes.map((o) => ({
        ...o,
        cards: o.cards.map(([i, v]) => {
          const [id, name, path] = d.cards[i];
          return {
            id: path, name, cents: v,
            img: id ? `https://tcgplayer-cdn.tcgplayer.com/product/${id}_200w.jpg` : null,
            imgLg: id ? `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg` : null,
          };
        }),
      })),
    })),
  ).src;
}

/** The calculator's source: prices only (the page never carries the names of a thousand cards). */
export function viewSource(setSlug: string, setName: string, v: BoxView, price: number | null) {
  const counted = v.slots.map((s) => s.outcomes.map((o, j) => (o.p > 0 && o.vals.length > 0 ? j : -1)).filter((j) => j >= 0));
  const { src, keys } = build(
    setSlug, setName, v.kind, v.packs, price,
    v.slots.map((s, i) => ({ label: s.label, count: s.count, outcomes: counted[i].map((j) => ({ label: s.outcomes[j].label, p: s.outcomes[j].p, foil: s.outcomes[j].foil, cards: s.outcomes[j].vals.map((c, n) => ({ id: String(n), name: "", cents: c })) })) })),
  );
  return { src, keys, counted };
}

/** The page's view with a visitor's own odds and packs in it. Ours, untouched, when they changed nothing. */
export function withEdits(v: BoxView, s: ReturnType<typeof viewSource>, e: Edits | null): BoxView {
  if (!e?.odds && !e?.packs) return v;
  const a = applied(s.src, e);
  const packs = a.products[0].packs;
  const was = copies(s.src.slots);
  const now = copies(a.slots);
  let at = 0;
  const slots = v.slots.map((slot, i) => {
    const picks = a.slots[at]?.picks ?? [];
    at += slot.count;
    const outcomes = [...slot.outcomes];
    s.counted[i].forEach((j, n) => (outcomes[j] = { ...outcomes[j], p: picks.find((p) => p.pool === s.keys[i][n])?.w ?? 0 }));
    return { ...slot, outcomes };
  });
  // A pull's chance follows its pool's: copies in a box are Poisson (model.ts cardChances).
  const pulls = v.pulls.map((p) => {
    let per = 0;
    let own = 0;
    for (const [i, slot] of v.slots.entries())
      s.counted[i].forEach((j, n) => {
        const o = slot.outcomes[j];
        if (o.foil !== p.foil || !o.vals.includes(p.v)) return;
        const each = (slot.count * o.p) / o.cards;
        const k = s.keys[i][n];
        per += each;
        own += each * (was[k] > 0 ? now[k] / was[k] : 1);
      });
    if (!per) return p;
    return { ...p, inBox: 1 - Math.pow(1 - p.inBox, ((own / per) * packs) / v.packs) };
  });
  return { ...v, packs, slots, pulls };
}
