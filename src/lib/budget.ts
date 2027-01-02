// The budget shopper's arithmetic (/[region]/budget): pick a budget, a style and a product type and get up to five products to look
// at. Pure, so tests/budget.test.ts checks the numbers the page prints. It is a discovery tool, never a checkout, and it invents
// nothing: every input is a product's own price, the median of the stores that have it in stock, and how many stores carry it.
//
// THE DEAL SCORE (printed in full on the page, so the number is never a black box), out of 100:
//   70 points  how far the cheapest price sits under the median of the independent stores in stock, 30% under or more = all 70
//              (a product with no median, under two stores, scores 0 here: we do not guess a saving)
//   30 points  how many independent stores have it in stock, 5 or more = all 30 (more stores, more price evidence)
// STYLE is about how much evidence sits behind the price, not a forecast of where it goes:
//   Safe       in stock at 3 or more stores
//   Balanced   in stock at 2 or more stores
//   Moonshot   in stock anywhere, including one store or TCGplayer alone: the thinnest price evidence

export const BUDGET_STYLES = ["safe", "balanced", "moonshot"] as const;
export type BudgetStyle = (typeof BUDGET_STYLES)[number];

export const STYLE_MIN_STORES: Record<BudgetStyle, number> = { safe: 3, balanced: 2, moonshot: 0 };

export const STYLE_LABEL: Record<BudgetStyle, { name: string; rule: string }> = {
  safe: { name: "Safe", rule: "in stock at 3 or more stores" },
  balanced: { name: "Balanced", rule: "in stock at 2 or more stores" },
  moonshot: { name: "Moonshot", rule: "in stock anywhere, even at one store" },
};

/** Whole currency units offered as presets (the page formats them in the market's own currency). */
export const BUDGET_PRESETS = [25, 50, 100, 250, 500, 1000] as const;

export const HAND_SIZE = 5;

/** A product as the page ships it to the browser: only what the score and a row need. */
export interface BudgetItem {
  slug: string;
  name: string;
  type: string;
  setCode: string | null;
  lowestCents: number;
  medianCents: number | null;
  stores: number;
}

export const SAVING_FULL_AT = 0.3;
export const STORES_FULL_AT = 5;
export const SAVING_POINTS = 70;
export const STORES_POINTS = 30;

/** Whole percent under the median ("18" for 18% under), 0 when there is no median or the price is not under it. */
export function savingPct(it: Pick<BudgetItem, "lowestCents" | "medianCents">): number {
  if (!it.medianCents || it.medianCents <= 0 || it.lowestCents >= it.medianCents) return 0;
  return Math.round((1 - it.lowestCents / it.medianCents) * 100);
}

export function dealScore(it: Pick<BudgetItem, "lowestCents" | "medianCents" | "stores">): number {
  const frac = it.medianCents && it.medianCents > 0 && it.lowestCents < it.medianCents ? (1 - it.lowestCents / it.medianCents) / SAVING_FULL_AT : 0;
  const saving = Math.min(1, Math.max(0, frac)) * SAVING_POINTS;
  const depth = (Math.min(Math.max(it.stores, 0), STORES_FULL_AT) / STORES_FULL_AT) * STORES_POINTS;
  return Math.round(saving + depth);
}

/** The one-line reason a product is in the hand: only facts from its own numbers. */
export function whyThisOne(it: BudgetItem, budgetCents: number, fmt: (cents: number) => string): string {
  const parts: string[] = [];
  const pct = savingPct(it);
  parts.push(pct >= 1 ? `${pct}% under the median of the stores that have it` : it.medianCents ? "priced at the stores' median" : "too few stores for a median");
  parts.push(it.stores > 0 ? `in stock at ${it.stores} ${it.stores === 1 ? "store" : "stores"}` : "on TCGplayer only");
  parts.push(`${fmt(Math.max(0, budgetCents - it.lowestCents))} of your budget left`);
  return parts.join(", ");
}

export interface BudgetPick {
  item: BudgetItem;
  score: number;
}

/** A pick spends at least this share of the budget, or a US$100 budget is answered with five single packs. */
export const SPEND_AT_LEAST = 0.4;

/**
 * Up to HAND_SIZE products at or under the budget that meet the style's evidence rule, best score first, then cheaper, then slug.
 * Products under SPEND_AT_LEAST of the budget are left out while anything dearer fits.
 */
export function dealHand(items: readonly BudgetItem[], budgetCents: number, style: BudgetStyle, type: string | null): BudgetPick[] {
  const min = STYLE_MIN_STORES[style];
  const fits = items.filter((it) => it.lowestCents > 0 && it.lowestCents <= budgetCents && it.stores >= min && (!type || it.type === type));
  const close = fits.filter((it) => it.lowestCents >= budgetCents * SPEND_AT_LEAST);
  return (close.length ? close : fits)
    .map((item) => ({ item, score: dealScore(item) }))
    .sort((a, b) => b.score - a.score || a.item.lowestCents - b.item.lowestCents || a.item.slug.localeCompare(b.item.slug))
    .slice(0, HAND_SIZE);
}
