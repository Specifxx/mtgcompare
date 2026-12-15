"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { money, plural } from "@/lib/format";
import { affordable, budgetCents, type PackPick } from "@/lib/pack-budget";
import type { RegionInfo } from "@/lib/regions";

export function PackBudget({ steps, region, market, currency }: Pick<RegionInfo, "region" | "market" | "currency"> & { steps: PackPick[] }) {
  const [input, setInput] = useState("");
  const [limit, setLimit] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  if (!steps.length) return <p id="pack-budget" className="mt-4 text-sm text-muted">Budget search is unavailable until packs are in stock.</p>;
  const price = (cents: number) => money(cents, market);
  const pick = limit === null ? undefined : affordable(steps, limit);
  function record(action: string) {
    try { track("pack_budget", { market, action }); } catch { /* Optional analytics */ }
  }
  function calculate(value: string) {
    const cents = budgetCents(value);
    setSubmitted(true);
    setLimit(cents);
    if (cents !== null) record(affordable(steps, cents) ? "match" : "below_minimum");
  }
  return (
    <section id="pack-budget" className="card mt-5 scroll-mt-28 p-4 sm:p-5" aria-labelledby="budget-title">
      <h2 id="budget-title" className="text-lg font-bold">How many packs can I get?</h2>
      <p className="mt-1 text-sm text-muted">Most packs in one sealed product from these tables. Excludes pre-orders, shipping and any tax added at checkout.</p>
      <form className="mt-3 flex items-end gap-2" onSubmit={e => { e.preventDefault(); calculate(input); }}>
        <label className="min-w-0 flex-1 text-sm font-semibold sm:max-w-56">
          Budget ({currency})
          <input className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink"
            type="text" inputMode="decimal" placeholder="50" value={input}
            onChange={e => { setInput(e.target.value); setSubmitted(false); setLimit(null); }}
            aria-invalid={submitted && limit === null} aria-describedby="budget-answer" />
        </label>
        <button type="submit" className="btn btn-primary min-h-11">Find packs</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {[25, 50, 100].map(n => (
          <button key={n} type="button" className={limit === n * 100 ? "chip chip-on" : "chip"}
            onClick={() => { setInput(String(n)); calculate(String(n)); }}>{price(n * 100)}</button>
        ))}
      </div>
      <div id="budget-answer" role="status" aria-atomic="true">
        {submitted && (limit === null ? (
          <p className="mt-3 text-sm">Enter an amount like 50 or 49.95, without a currency symbol.</p>
        ) : !pick ? (
          <p className="mt-3 text-sm">No match at {price(limit)}. The lowest price here is {price(steps[0].cents)} for {steps[0].name}.
            {" "}<button type="button" className="font-semibold underline" onClick={() => {
              const amount = (steps[0].cents / 100).toFixed(2);
              setInput(amount); calculate(amount);
            }}>Show that option</button>
            <Link className="mt-2 flex min-h-11 items-center font-semibold underline" prefetch={false}
              href={`/${region}/p/${steps[0].slug}#price-alert`} onClick={() => record("alert_open")}>
              View price alert options
            </Link>
          </p>
        ) : (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-lg font-bold">{plural(pick.packs, "pack")} for {price(pick.cents)}</p>
            <p className="mt-1 break-words text-sm">{pick.name}</p>
            <p className="mt-1 text-sm text-muted">{price(Math.round(pick.cents / pick.packs))} per pack · {price(limit - pick.cents)} left</p>
            <Link className="btn btn-primary mt-3 min-h-11" prefetch={false} href={`/${region}/p/${pick.slug}`}
              onClick={() => record("product_open")}>Compare stores</Link>
          </div>
        ))}
      </div>
    </section>
  );
}
