"use client";
// Market Insights' Premium gate (app/[region]/insights, 2026-12-17). Every visitor sees each list's first FREE_ROWS rows and its
// back-test; a member sees the whole list and the type screen. The rows are rendered on the server and handed in (they are built
// from public store prices; the gate sells the full lists and the screens, never a price). Clicks: `insights {k}`, and a lock press
// is premium_locked_click {feature: market_insights}, so /premium's funnel reads per feature (lib/feature-lock.ts).
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { pressLocked, upgradeHref } from "@/lib/feature-lock";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { track } from "@/lib/track";
import { usePremium } from "@/components/premium/usePremium";

export const FREE_ROWS = 3;

export function InsightsGate({ rows, types, total, noun }: { rows: ReactNode[]; types: string[]; total: number; noun: string }) {
  const pm = usePremium();
  const member = pm.status === "member";
  const [type, setType] = useState("");
  const kinds = [...new Set(types)].sort();
  const shown = rows
    .map((row, i) => ({ row, i }))
    .filter(({ i }) => !member || !type || types[i] === type)
    .slice(0, member ? rows.length : FREE_ROWS);
  const hidden = Math.max(0, total - FREE_ROWS);
  return (
    <div>
      {member && kinds.length > 1 && (
        <label className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Screen</span>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              track("insights", { k: "screen" });
            }}
            className="min-h-11 rounded-lg border border-line bg-surface px-3 text-base"
          >
            <option value="">Every product type</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      )}
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]" onClick={() => track("insights", { k: "row" })}>
        {shown.map(({ row, i }) => (
          <li key={i}>{row}</li>
        ))}
      </ol>
      {!member && hidden > 0 && pm.status !== "loading" && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink">
          <span>
            <strong>
              {hidden} more {noun}
            </strong>{" "}
            and the product-type screen are in Premium Market Insights · {PREMIUM_PRICE_LINE}.
          </span>
          <Link
            href={upgradeHref("market_insights", pm.status === "free")}
            prefetch={false}
            className="btn-primary min-h-10 px-4"
            onClick={() => {
              pressLocked("market_insights", pm.status === "free");
              track("insights", { k: "lock" });
            }}
          >
            {pm.status === "free" ? "See Premium" : "Sign in or get Premium"}
          </Link>
        </div>
      )}
    </div>
  );
}
