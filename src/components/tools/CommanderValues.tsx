"use client";

// The Commander deck value table: every row is in the server HTML; this only filters, sorts and folds it.
import Link from "@/components/Link";
import { useState } from "react";
import { usd } from "@/lib/cards-client";
import type { PreconRow } from "@/lib/precons-data";
import type { Region } from "@/lib/regions";
import { Field, INPUT, ToolCard } from "./ui";

const SORTS = { pct: "Most value for the price", value: "Cards worth the most", price: "Lowest sealed price", newest: "Newest" } as const;
type Sort = keyof typeof SORTS;
const SHOWN = 20;
const key = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ");

export function CommanderValues({ rows, region, pricesAt }: { rows: PreconRow[]; region: Region; pricesAt: string }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("pct");
  const [all, setAll] = useState(false);
  const words = key(q).split(" ").filter(Boolean);
  const list = rows
    .filter((r) => words.every((w) => key(`${r.name} ${r.best?.n ?? ""}`).includes(w)))
    .sort((a, b) =>
      sort === "pct" ? (b.pct ?? -1) - (a.pct ?? -1) : sort === "value" ? b.value - a.value : sort === "price" ? (a.price ?? 1e12) - (b.price ?? 1e12) : (b.released ?? "").localeCompare(a.released ?? "") || b.value - a.value,
    );
  const open = all || words.length > 0;
  return (
    <ToolCard label="Commander deck values">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Find a deck or a card">{(id) => <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Bloomburrow" autoComplete="off" className={INPUT} />}</Field>
        <Field label="Sort by">
          {(id) => (
            <select id={id} value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={INPUT}>
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div aria-hidden="true" className="mt-5 hidden grid-cols-[minmax(0,1fr)_7rem_7rem_6rem] gap-4 border-b border-line px-1 pb-2 text-xs font-semibold text-muted sm:grid">
        <span>Deck</span>
        <span className="text-right">Cards inside</span>
        <span className="text-right">Sealed, US</span>
        <span className="text-right">Cards ÷ price</span>
      </div>
      <ol className="mt-4 divide-y divide-line sm:mt-0">
        {list.map((r, i) => (
          <li key={r.slug} hidden={!open && i >= SHOWN}>
            <Link href={`/${region}/p/${r.slug}`} prefetch={false} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-1 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_6rem]">
              <span className="min-w-0">
                <span className="block font-semibold leading-snug text-ink group-hover:underline">{r.name}</span>
                {r.best && (
                  <span className="mt-0.5 block text-sm text-muted">
                    {r.best.n}, {usd(r.best.c)}
                  </span>
                )}
                <span className="tabular mt-0.5 block text-sm text-muted sm:hidden">
                  Cards {usd(r.value)} · {r.price ? `sealed from ${usd(r.price)}` : "no US price"}
                </span>
              </span>
              <span className="tabular hidden text-right font-semibold text-ink sm:block">{usd(r.value)}</span>
              <span className="tabular hidden text-right text-ink sm:block">
                {r.price ? <span className="whitespace-nowrap">From {usd(r.price)}</span> : "No price"}
                {r.stores > 0 && <span className="block text-xs text-muted">{r.stores === 1 ? "1 store" : `${r.stores} stores`}</span>}
              </span>
              <span className={`tabular text-right text-lg font-bold ${r.pct != null && r.pct >= 100 ? "text-open" : "text-ink"}`}>{r.pct != null ? `${r.pct}%` : "–"}</span>
            </Link>
          </li>
        ))}
      </ol>
      {!list.length && <p className="py-6 text-muted">No deck matches that. Try the set’s name or part of the deck’s.</p>}
      {!open && list.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-4 min-h-11 w-full sm:w-auto">
          Show all {list.length} decks
        </button>
      )}
      <p className="mt-4 text-sm leading-6 text-muted">
        Cards worth US$1 or more at TCGplayer’s market price, read {pricesAt.slice(0, 10)}, before fees. Sealed prices are US stores’ and TCGplayer’s lowest today, before postage.
      </p>
    </ToolCard>
  );
}
