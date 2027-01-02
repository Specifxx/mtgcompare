"use client";

import Link from "@/components/Link";
import { useMemo, useState } from "react";
import { BUDGET_PRESETS, BUDGET_STYLES, STYLE_LABEL, dealHand, whyThisOne, type BudgetItem, type BudgetStyle } from "@/lib/budget";
import { money } from "@/lib/format";
import type { Market, Region } from "@/lib/regions";

// The budget shopper's controls and hand (lib/budget.ts has the arithmetic and the score's formula). A discovery tool: each row links
// to the product page, where the stores' own prices and links are. No ad, no outbound link, nothing stored.
export function BudgetShopper({ items, region, market, types }: { items: BudgetItem[]; region: Region; market: Market; types: string[] }) {
  const [budget, setBudget] = useState<number>(100);
  const [style, setStyle] = useState<BudgetStyle>("balanced");
  const [type, setType] = useState<string>("");
  const fmt = (cents: number) => money(cents, market);
  const hand = useMemo(() => dealHand(items, budget * 100, style, type || null), [items, budget, style, type]);

  const pill = (on: boolean) => `chip min-h-10 ${on ? "chip-on" : ""}`;
  return (
    <div className="mt-6">
      <fieldset>
        <legend className="eyebrow mb-2">Budget</legend>
        <div className="flex flex-wrap gap-2">
          {BUDGET_PRESETS.map((b) => (
            <button key={b} type="button" aria-pressed={budget === b} className={pill(budget === b)} onClick={() => setBudget(b)}>
              {fmt(b * 100)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="eyebrow mb-2">Style</legend>
        <div className="flex flex-wrap gap-2">
          {BUDGET_STYLES.map((s) => (
            <button key={s} type="button" aria-pressed={style === s} className={pill(style === s)} onClick={() => setStyle(s)}>
              {STYLE_LABEL[s].name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          {STYLE_LABEL[style].name}: {STYLE_LABEL[style].rule}.
        </p>
      </fieldset>
      <label className="mt-4 block text-sm">
        <span className="eyebrow mb-2 block">Product type</span>
        <select className="min-h-10 rounded-lg border border-line bg-surface px-3" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Any type</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>

      <h2 className="mt-8 font-display text-2xl font-bold tracking-tight">Five to look at</h2>
      {hand.length === 0 ? (
        <p className="mt-3 text-muted">Nothing in stock fits that budget and style right now. Try a bigger budget or a different style.</p>
      ) : (
        <ol className="mt-4 grid gap-3" aria-label={`Up to five products at or under ${fmt(budget * 100)}`}>
          {hand.map(({ item, score }) => (
            <li key={item.slug} className="card flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Link href={`/${region}/p/${item.slug}`} prefetch={false} className="font-semibold text-ink hover:underline">
                  {item.name}
                </Link>
                <p className="mt-1 text-sm text-muted">{whyThisOne(item, budget * 100, fmt)}.</p>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-lg font-bold">{fmt(item.lowestCents)}</div>
                <div className="text-sm text-muted">Deal Score {score}/100</div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
