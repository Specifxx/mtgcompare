// What /card-prices/compare shows, from the committed card, price and reference files. SERVER ONLY: no network, no database.
import { compareRows, namesIn, shelfGap, STAPLES, type CompareRow, type GapBand } from "./card-compare";
import { cardSearch } from "./card-search";
import type { SetHit } from "./card-find";
import { readSet, readSets } from "./cards";
import { nameKey, plainName, type DeckPrinting } from "./deck";
import { deckIndex } from "./deck-index";
import { refFor } from "./ref-prices-data";

export interface Compared {
  /** The card the words were read as; null when none is. */
  name: string | null;
  rows: CompareRow[];
  printings: number;
  /** Other cards the words match. */
  others: string[];
  sets: SetHit[];
  /** The words as put right, when nothing is spelled that way. */
  fixed: string | null;
}

function withNames(list: readonly DeckPrinting[], now: number) {
  const { names } = deckIndex();
  return list.map((c) => ({ ...c, setName: names.get(c.set) ?? c.set, n: readSet(c.set).find((x) => x.id === c.id)?.n ?? "", refs: refFor(c.set, c.id, now) }));
}

export function compareCard(q: string, now: number = Date.now()): Compared {
  const none: Compared = { name: null, rows: [], printings: 0, others: [], sets: [], fixed: null };
  if (!q.trim()) return none;
  const { index } = deckIndex();
  const found = cardSearch(q, 60);
  // The card named in full, else the best match the card search has. A set's whole name is the set, not its dearest card.
  const exact = index.get(nameKey(q));
  const isSet = !exact && !!found.sets[0]?.exact;
  const list = exact ?? (isSet ? undefined : found.hits.map((h) => index.get(nameKey(plainName(h.n)))).find(Boolean));
  if (!list?.length) return { ...none, sets: found.sets, fixed: found.fixed };
  const printings = withNames(list, now);
  const name = plainName(printings[0].n);
  return { name, rows: compareRows(printings), printings: printings.length, others: namesIn(found.hits, name), sets: exact ? [] : found.sets, fixed: exact ? null : found.fixed };
}

export interface StapleRow {
  name: string;
  printings: number;
  /** Its printing and finish with the lowest TCGplayer market price. */
  low: CompareRow;
  /** The highest TCGplayer market price among its printings, US cents. */
  high: number;
}
let staples: { at: string; rows: StapleRow[]; gap: GapBand[] } | null = null;

/** The daily table and the shelf-price study; kept until the data changes or a source goes stale (six hours at most). */
export function compareDaily(now: number = Date.now()): { rows: StapleRow[]; gap: GapBand[] } {
  const at = `${readSets().generatedAt}|${Math.floor(now / 21_600_000)}`;
  if (staples?.at === at) return staples;
  const { index } = deckIndex();
  const rows = STAPLES.flatMap((name): StapleRow[] => {
    const all = compareRows(withNames(index.get(nameKey(name)) ?? [], now)).filter((r) => r.tcg != null);
    return all.length ? [{ name, printings: new Set(all.map((r) => r.id)).size, low: all[0], high: all.at(-1)!.tcg! }] : [];
  });
  function* pairs(): Generator<[number, number]> {
    for (const list of new Set(index.values()))
      for (const c of list) {
        const ck = c.p[0] ? refFor(c.set, c.id, now).ck?.[0] : null;
        if (c.p[0] && ck) yield [c.p[0], ck];
      }
  }
  staples = { at, rows, gap: shelfGap(pairs()) };
  return staples;
}
