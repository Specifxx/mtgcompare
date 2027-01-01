// Commander decks opened: what the 100 cards inside sell for, beside the sealed box (owner, 2027-01-01: "Same with MTG"; DECISIONS.md).
// The decklists are data/precons/decks.json (scripts/precon-decks.ts); the card prices are the day's TCGplayer market prices of exactly
// the printing and finish in the box. Pure: the page passes the rows in. A card with no recent sale is counted, never given a price.
import type { Prices } from "./cards";

/** [TCGplayer card id, copies, finish: 0 normal, 1 foil, 2 etched]. */
export type PreconCard = [id: number, qty: number, finish: 0 | 1 | 2];
export interface Precon {
  /** MTGJSON's file name: the deck's own key. */
  file: string;
  name: string;
  released: string | null;
  /** TCGplayer ids of the sealed deck. */
  box: number[];
  cards: PreconCard[];
  /** Copies with no TCGplayer id. */
  miss: number;
}
export interface PreconFile {
  readAt: string;
  decks: Precon[];
}

interface JsonCard {
  count?: number;
  isFoil?: boolean;
  isEtched?: boolean;
  identifiers?: { tcgplayerProductId?: string; tcgplayerEtchedProductId?: string };
}
export interface JsonDeck {
  name: string;
  releaseDate?: string | null;
  sealedProductUuids?: string[] | null;
  commander?: JsonCard[];
  mainBoard?: JsonCard[];
}

/** An MTGJSON deck as we keep it, or null: no sealed box we can name by id, or not a 100-card deck. */
export function deckFromJson(file: string, d: JsonDeck, boxes: ReadonlyMap<string, number>): Precon | null {
  const box = [...new Set((d.sealedProductUuids ?? []).flatMap((u) => boxes.get(u) ?? []))];
  const sum = new Map<string, PreconCard>();
  let copies = 0, miss = 0;
  for (const c of [...(d.commander ?? []), ...(d.mainBoard ?? [])]) {
    const qty = c.count ?? 1;
    copies += qty;
    const etched = Number(c.identifiers?.tcgplayerEtchedProductId) || 0;
    const id = (c.isEtched && etched) || Number(c.identifiers?.tcgplayerProductId) || 0;
    if (!id) {
      miss += qty;
      continue;
    }
    const finish = c.isEtched ? 2 : c.isFoil ? 1 : 0;
    const k = `${id}|${finish}`;
    const row = sum.get(k);
    if (row) row[1] += qty;
    else sum.set(k, [id, qty, finish]);
  }
  return box.length && copies === 100 ? { file, name: d.name, released: d.releaseDate ?? null, box, cards: [...sum.values()], miss } : null;
}
