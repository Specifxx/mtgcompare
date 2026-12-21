// Boxes and cases everywhere, W3 (owner, 2026-12-18; lib/sealed-rank.ts): a search about one set leads with that set's case and
// box. "About one set": the query names a sealed type (box, case, ETB, bundle, display) or the top three results share a set. The
// lead comes from the whole index (a case the first eight results missed still leads), only products TCGplayer has open (a live
// paid row), at most two, case first. Pure; the search box applies it only for the programme's "on" arm, from 22 Dec.
import { BX_START } from "./bx-boot";
import { orderSealed } from "./sealed-rank";

interface Item {
  slug: string;
  name: string;
  productType: string;
  setCode: string | null;
  marketplaceOpen: boolean;
  inStockStores: number;
}

const TYPE_WORDS = /\b(box|boxes|case|cases|display|bundle|sealed)\b/i;

export function setOfResults(products: readonly Item[]): string | null {
  const top = products.slice(0, 3).map((p) => p.setCode);
  return top.length >= 1 && top[0] && top.every((c) => c === top[0]) ? top[0] : null;
}

export function boxFirstProducts<T extends Item>(products: readonly T[], all: readonly T[], q: string, limit: number, now: number = Date.now()): { products: T[]; lead: number } {
  if (now < Date.parse(BX_START) || products.length === 0) return { products: [...products], lead: 0 };
  const set = setOfResults(products) ?? (TYPE_WORDS.test(q) ? products[0].setCode : null);
  if (!set) return { products: [...products], lead: 0 };
  const lead = orderSealed(
    all.filter((p) => p.setCode === set),
    (p) => ({ set: p.setCode, type: `${p.productType} ${p.name}`, pop: p.inStockStores, live: p.marketplaceOpen }),
    { limit: 2, tiers: [0, 1] },
  );
  return { products: [...lead, ...products.filter((p) => !lead.includes(p))].slice(0, limit), lead: lead.length };
}
