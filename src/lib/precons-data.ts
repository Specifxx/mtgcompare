// Server-side reads of data/precons/values.json (scripts/precon-values.ts). No network, no database.
import fs from "node:fs";
import path from "node:path";
import { prisma } from "./db";
import { preconsFresh, type PreconValue, type PreconValuesFile } from "./precons";
import { tcgIdOfUrl } from "./tcg-market";

let file: PreconValuesFile | null = null;
export function readPreconValues(now: number = Date.now()): PreconValuesFile | null {
  if (!file)
    try {
      file = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "precons", "values.json"), "utf8")) as PreconValuesFile;
    } catch {
      return null; // no file yet: the blocks are simply absent
    }
  return preconsFresh(file.pricesAt, now) ? file : null;
}

/** The cards in a sealed Commander deck, by the deck's TCGplayer id; null for anything else. */
export function preconOf(tcgId: string | number | null | undefined): { deck: PreconValue; pricesAt: string } | null {
  const id = Number(tcgId);
  const f = id ? readPreconValues() : null;
  const deck = f?.decks.find((d) => d.box.includes(id));
  return f && deck ? { deck, pricesAt: f.pricesAt } : null;
}

export interface PreconRow {
  slug: string;
  name: string;
  image: string | null;
  released: string | null;
  /** US cents. */
  value: number;
  cards: number;
  /** The cheapest open US price, and how many US stores have it; null when none does. */
  price: number | null;
  stores: number;
  /** value / price, whole percent; null with no price. */
  pct: number | null;
  best: { n: string; c: number } | null;
}

/** Every sealed Commander deck we can open, by what share of its US price the cards come to. */
export async function preconRanking(): Promise<{ rows: PreconRow[]; pricesAt: string } | null> {
  const f = readPreconValues();
  if (!f) return null;
  const by = new Map(f.decks.flatMap((d) => d.box.map((b) => [String(b), d] as const)));
  const products = await prisma.product.findMany({
    where: { productType: "Commander Deck" },
    select: {
      slug: true, name: true, imageUrl: true,
      offers: { where: { store: "tcgplayer" }, select: { url: true }, take: 1 },
      stats: { where: { market: "US" }, select: { lowestPriceCents: true, inStockStores: true, marketplaceOpen: true } },
    },
  });
  const rows: PreconRow[] = [];
  for (const p of products) {
    const d = by.get(tcgIdOfUrl(p.offers[0]?.url) ?? "");
    if (!d) continue;
    const s = p.stats[0];
    const price = s && (s.inStockStores > 0 || s.marketplaceOpen) ? s.lowestPriceCents : null;
    rows.push({
      slug: p.slug, name: p.name, image: p.imageUrl, released: d.released, value: d.value, cards: d.cards, price, stores: s?.inStockStores ?? 0,
      pct: price ? Math.round((d.value / price) * 100) : null, best: d.top[0] ? { n: d.top[0].n.replace(/\s*\(\d+\)$/, ""), c: d.top[0].c } : null,
    });
  }
  return { rows: rows.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.value - a.value), pricesAt: f.pricesAt };
}
