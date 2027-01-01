// The deck price checker's rules (owner, 2027-01-01: "Same with MTG"; DECISIONS.md "Deck prices and opened Commander decks"): a pasted
// list (Moxfield, Archidekt, Arena, MTGO or typed) read into lines, each card found by its full name, never by a guess. Prices are
// TCGplayer's market prices. Pure: the card rows are passed in, so the route, the browser and the tests share it
// (never import a value from ./cards here: it reads files).
import type { Prices } from "./cards";
import { cheapestFinish } from "./card-read";

export const MAX_LINES = 400;
export const MAX_TEXT = 30_000;
/** TCGplayer's own cap on one mass entry. */
export const MASS_ENTRY_LINES = 75;

export interface DeckLine {
  qty: number;
  name: string;
  /** The printing the list names, when it does ("2XM", "129"). */
  set?: string;
  no?: string;
  foil?: boolean;
}
export interface ParsedDeck {
  lines: DeckLine[];
  /** Lines we could not read as a card. */
  skipped: string[];
  /** The list was longer than MAX_LINES. */
  cut: boolean;
}

const HEADER = /^(?:about|deck|main ?(?:board|deck)?|side ?board|commanders?|companion|maybe ?board|considering|tokens?|creatures?|instants?|sorcer(?:y|ies)|artifacts?|enchantments?|planeswalkers?|battles?|lands?|name .*)\s*(?:\(\d+\))?\s*:?$/i;
/** Sections whose cards are not in the deck. */
const OUT = /^(?:maybe ?board|considering|tokens?)\b/i;

export function parseDeck(text: string): ParsedDeck {
  const sum = new Map<string, DeckLine>();
  const skipped: string[] = [];
  let out = false, cut = false;
  for (const raw of text.slice(0, MAX_TEXT).split(/\r?\n/)) {
    let l = raw.replace(/\s+/g, " ").trim();
    if (!l || /^(?:\/\/|#)/.test(l)) continue;
    if (HEADER.test(l)) {
      out = OUT.test(l);
      continue;
    }
    if (out) continue;
    l = l.replace(/^SB:\s*/i, "");
    const q = /^(\d{1,3})\s*x?\s+(.+)$/i.exec(l);
    const qty = q ? Number(q[1]) : 1;
    let name = q ? q[2] : l;
    // Archidekt's categories and labels, Moxfield's foil marks and tags.
    name = name.replace(/\s+#.*$/, "").replace(/\s*\^[^^]*\^\s*$/, "").replace(/(\)\s*[^\s[]*)\s+\[[^\]]*\]\s*$/, "$1").replace(/\s+\[[^\]]{7,}\]\s*$/, "");
    const foil = /\s\*[FE]\*/i.test(name);
    name = name.replace(/\s*\*[A-Z]+\*/gi, "").trim();
    const p = /^(.+?)\s+[([]([A-Za-z0-9_]{2,6})[)\]](?:\s+#?([A-Za-z0-9★†-]{1,8}))?$/.exec(name);
    const line: DeckLine = { qty, name: (p ? p[1] : name).trim() };
    if (p) line.set = p[2].toLowerCase();
    if (p?.[3]) line.no = p[3].toLowerCase();
    if (foil) line.foil = true;
    if (!qty || line.name.length < 2 || line.name.length > 150 || !/[a-z]/i.test(line.name) || /^https?:/i.test(line.name)) {
      skipped.push(raw.trim().slice(0, 80));
      continue;
    }
    const k = `${nameKey(line.name)}|${line.set ?? ""}|${line.no ?? ""}|${foil}`;
    const old = sum.get(k);
    if (old) old.qty += qty;
    else if (sum.size >= MAX_LINES) cut = true;
    else sum.set(k, line);
  }
  return { lines: [...sum.values()], skipped, cut };
}

/** One printing of a card, as the index keeps it. */
export interface DeckPrinting {
  set: string;
  s: string;
  no: string;
  id: number;
  p: Prices;
}
export type DeckIndex = ReadonlyMap<string, readonly DeckPrinting[]>;

/** "Fire//Ice", "Fire / Ice" and "Fire // Ice" are one name; accents and apostrophes don't matter. */
export function nameKey(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/æ/gi, "ae").replace(/['’]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/** A catalogue name without its bracketed treatments: "Sol Ring (0057) (Foil Etched)" → "Sol Ring". */
export function plainName(name: string): string {
  let n = name;
  while (/\S\s*\([^)]*\)\s*$/.test(n)) n = n.replace(/\s*\([^)]*\)\s*$/, "");
  return n;
}

// Not a card you can sleeve up in an English deck: gold-bordered, square-cornered or 30th Anniversary reprints, oversized and display
// cards, playtest cards, and foreign printings.
const NOT_A_DECK_SET = /^(?:oversize-cards|world-championship-decks|collectors-edition|international-edition|30th-anniversary-edition|.*playtest-cards|.*foreign.*|.*art-series.*)$/;
const NOT_A_DECK_CARD = /\((?:CE|IE|Oversized?|Display Commander|[^)]*Puzzle[^)]*|Spanish|Italian|French|German|Portuguese|Japanese|Russian|Korean|Chinese|JP [^)]*|[^)]*Art Card[^)]*)\)/i;
export const deckPrinting = (set: string, name: string): boolean => !NOT_A_DECK_SET.test(set) && !NOT_A_DECK_CARD.test(name);

/** Every usable printing by name; a two-faced card also answers to its front face when no other card has that name. */
export function buildDeckIndex(rows: Iterable<DeckPrinting & { n: string }>): DeckIndex {
  const out = new Map<string, DeckPrinting[]>();
  const fronts = new Map<string, string>();
  for (const { n, ...c } of rows) {
    if (!deckPrinting(c.set, n)) continue;
    const plain = plainName(n);
    const k = nameKey(plain);
    if (!k) continue;
    const list = out.get(k);
    if (list) list.push(c);
    else out.set(k, [c]);
    const at = plain.indexOf(" // ");
    if (at > 0) fronts.set(nameKey(plain.slice(0, at)), k);
  }
  for (const [front, k] of fronts) if (!out.has(front)) out.set(front, out.get(k)!);
  return out;
}

export interface PricedPrinting extends Omit<DeckPrinting, "p"> {
  cents: number;
  /** 0 normal, 1 foil, 2 etched. */
  f: 0 | 1 | 2;
}
export interface PricedLine {
  qty: number;
  name: string;
  found: boolean;
  /** The cheapest printing with a recent sale; null when none sold lately. */
  low: PricedPrinting | null;
  /** The printing the list names, priced; null when it names none, or we can't tell which, or it had no recent sale. */
  own: PricedPrinting | null;
  printings: number;
}

const bare = (no: string) => no.toLowerCase().replace(/\/.*$/, "").replace(/^0+(?=.)/, "");
const pick = (c: DeckPrinting, v: [number, 0 | 1 | 2]): PricedPrinting => ({ set: c.set, s: c.s, no: c.no, id: c.id, cents: v[0], f: v[1] });

export function priceDeck(lines: readonly DeckLine[], index: DeckIndex, abbrOf: ReadonlyMap<string, string>): PricedLine[] {
  return lines.map((l) => {
    // The name as typed, else its front face (a list may write both faces where TCGplayer prints one).
    const all = index.get(nameKey(l.name)) ?? (/\//.test(l.name) ? index.get(nameKey(l.name.split("/")[0])) : undefined) ?? [];
    let low: PricedPrinting | null = null;
    for (const c of all) {
      const v = cheapestFinish(c.p);
      if (v && (!low || v[0] < low.cents)) low = pick(c, v);
    }
    let own: PricedPrinting | null = null;
    if (l.set) {
      const same = all.filter((c) => abbrOf.get(c.set) === l.set && (!l.no || bare(c.no) === bare(l.no)));
      // Several treatments and no number: we can't tell which one it is.
      if (same.length === 1) {
        const p = same[0].p;
        const v: [number, 0 | 1 | 2] | null = l.foil ? (p[1] ? [p[1], 1] : p[2] ? [p[2], 2] : null) : cheapestFinish(p);
        if (v) own = pick(same[0], v);
      }
    }
    return { qty: l.qty, name: l.name, found: all.length > 0, low, own, printings: all.length };
  });
}

const BASIC = /^(?:snow-covered-)?(?:plains|island|swamp|mountain|forest|wastes)$/;
export const isBasic = (name: string): boolean => BASIC.test(nameKey(name));

export interface DeckTotal {
  cents: number;
  /** Copies priced. */
  cards: number;
  /** Copies found but with no recent sale. */
  unpriced: number;
  /** Copies whose name we could not find. */
  missing: number;
}
/** The deck at its cheapest printings, or (own) at the printings the list names where we know them. */
export function deckTotal(rows: readonly PricedLine[], own = false): DeckTotal {
  const t: DeckTotal = { cents: 0, cards: 0, unpriced: 0, missing: 0 };
  for (const r of rows) {
    const c = (own && r.own) || r.low;
    if (c) {
      t.cents += c.cents * r.qty;
      t.cards += r.qty;
    } else if (r.found) t.unpriced += r.qty;
    else t.missing += r.qty;
  }
  return t;
}

/** TCGplayer's mass entry pages for a list, MASS_ENTRY_LINES cards each: names only, so the shopper picks the printing there. */
export function massEntryUrls(rows: readonly { qty: number; name: string }[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += MASS_ENTRY_LINES) {
    const c = rows.slice(i, i + MASS_ENTRY_LINES).map((r) => `${r.qty} ${r.name}`).join("||");
    out.push(`https://www.tcgplayer.com/massentry?productline=Magic&c=${encodeURIComponent(c)}`);
  }
  return out;
}
