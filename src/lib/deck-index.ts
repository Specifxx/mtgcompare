// The deck price checker's card index, built once per server instance from data/cards/ (~0.3 s, ~100,000 printings). SERVER ONLY.
import { readSet, readSets } from "./cards";
import { buildDeckIndex, priceDeck, type DeckLine, type DeckPrinting, type PricedLine } from "./deck";

let built: { index: ReturnType<typeof buildDeckIndex>; abbr: Map<string, string>; names: Map<string, string> } | null = null;

function* rows(): Generator<DeckPrinting & { n: string }> {
  for (const set of readSets().sets) for (const c of readSet(set.slug)) yield { set: set.slug, s: c.s, no: c.no, id: c.id, p: c.p, n: c.n };
}

/** The index, the sets' codes and their names, built on first use. */
export function deckIndex() {
  const file = readSets();
  return (built ??= {
    index: buildDeckIndex(rows()),
    abbr: new Map(file.sets.flatMap((s) => (s.abbr ? [[s.slug, s.abbr.toLowerCase()] as const] : []))),
    names: new Map(file.sets.map((s) => [s.slug, s.name])),
  });
}

export function deckPrices(lines: readonly DeckLine[]): { rows: PricedLine[]; sets: Record<string, string>; pricesAt: string } {
  const file = readSets();
  const built = deckIndex();
  const priced = priceDeck(lines, built.index, built.abbr);
  const sets: Record<string, string> = {};
  for (const r of priced) for (const c of [r.low, r.own]) if (c) sets[c.set] = built.names.get(c.set) ?? c.set;
  return { rows: priced, sets, pricesAt: file.generatedAt };
}
