"use client";

import { useEffect, useState } from "react";
import { OutboundLink } from "./OutboundLink";
import { visitorRegion } from "@/lib/au-direct";
import { FETCH_RETAILER, REL_SPONSORED } from "@/lib/affiliate";
import type { FetchRows } from "@/lib/fetchtcg";

const money = (cents: number, currency: "AUD" | "NZD") => `${currency === "AUD" ? "A$" : "NZ$"}${(cents / 100).toFixed(2)}`;

/**
 * The card page's Fetch TCG rows (lib/fetchtcg.ts; owner, 2026-12-17). Fetch sells in Australia and New Zealand only, so the
 * server HTML has nothing here: the visitor's browser shows the rows of its own region (saved pick, else time zone), in that
 * market's currency. A paid row with a small Ad tag, under eBay and TCGplayer, never "the cheapest".
 */
export function FetchCardRow({ au, nz }: { au: FetchRows | null; nz: FetchRows | null }) {
  const [rows, setRows] = useState<FetchRows | null>(null);
  useEffect(() => {
    try {
      let tz: string | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        /* no Intl time zone */
      }
      const r = visitorRegion(localStorage.getItem("mtg-region"), tz);
      setRows(r === "au" ? au : r === "nz" ? nz : null);
    } catch {
      /* storage blocked: no row */
    }
  }, [au, nz]);
  if (!rows) return null;
  return (
    <>
      {rows.rows.map((r) => (
        <li key={r.finish} data-fetch-row className="card flex items-center justify-between gap-3 px-4 py-3">
          <span className="min-w-0">
            <span className="block font-semibold">
              Fetch TCG{rows.rows.length > 1 || r.finish !== "Normal" ? ` (${r.finish.toLowerCase()})` : ""}{" "}
              <span className="ml-1 rounded border border-line px-1 text-[10px] font-medium uppercase tracking-wide text-muted">Ad</span>
            </span>
            <span className="text-xs text-muted">
              <span className="tabular font-semibold text-ink">{money(r.priceCents, rows.currency)}</span> {r.condition} · in stock · postage at checkout
            </span>
          </span>
          <OutboundLink href={r.url} rel={REL_SPONSORED} retailer={FETCH_RETAILER} placement="card-fetch" className="btn-ghost min-h-11 shrink-0">
            View on Fetch <span aria-hidden="true">↗</span>
          </OutboundLink>
        </li>
      ))}
    </>
  );
}
