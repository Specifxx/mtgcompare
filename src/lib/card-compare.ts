// ONE CARD, EVERY PRINTING, THREE MARKETPLACES (owner, 2027-01-02, on Google's "compare mtg card prices": "have a look at the top 10 websites ...
// copy them what they're doing for MTG compare"; DECISIONS.md). The rules of /card-prices/compare. Pure: the page's reader and the tests share it.
// Each figure stays in the marketplace's own currency, so nothing here converts one or ranks a marketplace against another.
import { nameKey, plainName } from "./deck";
import type { Prices } from "./cards";
import type { CardRef } from "./ref-prices";

export const FINISHES = ["Normal", "Foil", "Etched foil"] as const;

export interface ComparePrinting {
  set: string;
  setName: string;
  s: string;
  no: string;
  id: number;
  /** The catalogue's name, treatments included ("Sol Ring (Borderless)"). */
  n: string;
  p: Prices;
  refs: CardRef;
}
/** One printing in one finish. Cents of each marketplace's own currency: TCGplayer and Card Kingdom US$, Cardmarket EUR. */
export interface CompareRow extends Omit<ComparePrinting, "p" | "refs"> {
  f: 0 | 1 | 2;
  /** "Borderless", "Showcase, Serial Numbered", or "". */
  treatment: string;
  tcg: number | null;
  ck: number | null;
  ckPath: string | null;
  cm: number | null;
  cmId: number | null;
}

/** "Sheoldred (Borderless) (Foil Etched)" → "Borderless, Foil Etched". */
export function treatmentOf(name: string): string {
  return [...name.slice(plainName(name).length).matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim()).filter((t) => t && !/^\d+$/.test(t)).join(", ");
}

/** Every printing and finish with a price somewhere, lowest TCGplayer market price first; those TCGplayer has no recent sale of come last. */
export function compareRows(printings: readonly ComparePrinting[]): CompareRow[] {
  const out: CompareRow[] = [];
  for (const { p, refs, ...c } of printings)
    for (const f of [0, 1, 2] as const) {
      const ck = f < 2 ? (refs.ck?.[f] as number | null | undefined) ?? null : null;
      const cm = f < 2 ? (refs.cm?.[f] as number | null | undefined) ?? null : null;
      const tcg = p[f] || null;
      if (tcg == null && ck == null && cm == null) continue;
      out.push({ ...c, f, treatment: treatmentOf(c.n), tcg, ck, ckPath: ck != null ? refs.ck![2] : null, cm, cmId: cm != null ? refs.cm![2] : null });
    }
  return out.sort((a, b) => (a.tcg ?? Infinity) - (b.tcg ?? Infinity) || a.id - b.id || a.f - b.f);
}

/** The names a search found, one each, best match first. */
export function namesIn(hits: readonly { n: string }[], except = "", max = 8): string[] {
  const seen = new Set([nameKey(except)]);
  const out: string[] = [];
  for (const h of hits) {
    const n = plainName(h.n);
    const k = nameKey(n);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(n);
    if (out.length === max) break;
  }
  return out;
}

/** Price bands the shelf-price study is split by, US cents: [from, below]. */
export const BANDS: readonly [number, number][] = [[500, 2_000], [2_000, 10_000], [10_000, Infinity]];
export interface GapBand {
  from: number;
  to: number;
  /** Printings that had both prices. */
  n: number;
  /** Card Kingdom's shelf price over TCGplayer's market price: the quarter marks and the middle one. */
  q1: number;
  median: number;
  q3: number;
}
/** Fewer printings than this say nothing. */
export const BAND_MIN = 100;
/** Both US$ prices of the normal finish, one pair a printing: [TCGplayer, Card Kingdom]. */
export function shelfGap(pairs: Iterable<readonly [number, number]>): GapBand[] {
  const by = BANDS.map(() => [] as number[]);
  for (const [tcg, ck] of pairs) {
    const i = BANDS.findIndex(([a, b]) => tcg >= a && tcg < b);
    if (i >= 0) by[i].push(ck / tcg);
  }
  return by.flatMap((r, i) => {
    if (r.length < BAND_MIN) return [];
    r.sort((a, b) => a - b);
    const at = (q: number) => r[Math.floor((r.length - 1) * q)];
    return [{ from: BANDS[i][0], to: BANDS[i][1], n: r.length, q1: at(0.25), median: at(0.5), q3: at(0.75) }];
  });
}
/** 1.276 → "28% above", 0.97 → "3% below", 1.004 → "the same". */
export function gapWords(r: number): string {
  const pct = Math.round((r - 1) * 100);
  return pct === 0 ? "the same" : `${Math.abs(pct)}% ${pct > 0 ? "above" : "below"}`;
}

/** The cards the page prices every day: staples of Commander and the eternal formats, bought one at a time in many printings. */
export const STAPLES: readonly string[] = [
  "Sol Ring", "Arcane Signet", "Command Tower", "Swords to Plowshares", "Path to Exile", "Counterspell", "Lightning Bolt", "Birds of Paradise",
  "Cyclonic Rift", "Rhystic Study", "Smothering Tithe", "Esper Sentinel", "Demonic Tutor", "Fierce Guardianship", "Deflecting Swat", "Teferi's Protection",
  "Doubling Season", "Craterhoof Behemoth", "Atraxa, Praetors' Voice", "Sheoldred, the Apocalypse", "Orcish Bowmasters", "Ragavan, Nimble Pilferer",
  "The One Ring", "Force of Will", "Scalding Tarn", "Misty Rainforest", "Ancient Tomb", "Vivi Ornitier",
];
