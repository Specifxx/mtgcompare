import type { BasketPlan, BasketResult } from "./basket-optimize";

export type Choice = "plan" | "singleStore" | "twoStores";
export type Item = { slug: string; qty: number };
export type Option = {
  id: Choice;
  storeCount: number;
  totalCents: number;
  itemsCents: number;
  shippingCents: number;
  topUpCents: number;
  estimated: boolean;
};

// Explicit public fields only. Store names, checkout URLs and product assignments stay private.
export function optionsFor(result: BasketResult): Option[] {
  const options: Option[] = [];
  function add(id: Choice, p: BasketPlan | null) {
    if (!p?.storeCount || p.coveredCopies !== result.plan.coveredCopies || p.matchedCards !== result.plan.matchedCards) return;
    if (options.some(x => x.storeCount === p.storeCount)) return;
    options.push({
      id, storeCount: p.storeCount, totalCents: p.totalCents, itemsCents: p.itemsCents,
      shippingCents: p.shippingCents, topUpCents: p.topUpCents,
      estimated: p.stores.some(s => s.postage.basis === "estimate" || !!s.postage.beyondMeasured || !!s.postage.upTo),
    });
  }
  add("plan", result.plan);
  add("singleStore", result.alternatives.singleStore);
  add("twoStores", result.alternatives.twoStores);
  return options;
}

export function validList(v: unknown, limit: number): v is Item[] {
  return Array.isArray(v) && v.length <= limit && new Set(v.map(l => l?.slug)).size === v.length &&
    v.every(l => typeof l?.slug === "string" && /^[a-z0-9][a-z0-9-]{0,159}$/.test(l.slug)
      && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= 20);
}

export function readDraft(key: string, base: string, limit: number): Item[] | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) || "null");
    return v?.base === base && validList(v.lines, limit) ? v.lines.map(({slug, qty}: Item) => ({slug, qty})) : null;
  } catch { return null; }
}

// Share only public product slugs and counts. Prices are recalculated in the recipient's market.
export function listHash(lines: Item[]) {
  return "#list=" + lines.map(l => l.slug + ":" + l.qty).join(",");
}

export function parseHash(hash: string, limit: number): Item[] | null {
  if (!hash.startsWith("#list=") || hash.length > limit * 205 + 6) return null;
  const lines = hash.slice(6).split(",").map(entry => {
    const [slug, qty] = entry.split(":");
    return { slug, qty: Number(qty) };
  });
  return validList(lines, limit) && listHash(lines) === hash ? lines : null;
}
