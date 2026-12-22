"use client";

import { useEffect, useState } from "react";
import { validList, type Item } from "@/lib/basket-options";
import type { Region } from "@/lib/regions";

type Hit = { slug: string; name: string };

export function BasketSearch({ market, lines, add }: { market: string; lines: Item[]; add: (hit: Hit) => void }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [message, setMessage] = useState("");
  const term = query.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    async function find() {
      const [{ loadIndex }, { rankSearch }] = await Promise.all([import("@/lib/index-client"), import("@/lib/search-index")]);
      const index = await loadIndex(market.toLowerCase() as Region);
      const { products, total, closest } = rankSearch(index.cards, term, 6);
      if (controller.signal.aborted) return;
      const found = (total ? products : closest).filter((p: Hit) => validList([{ slug: p.slug, qty: 1 }], 1) && typeof p.name === "string");
      setHits(found);
      setMessage(!found.length ? "No sealed products found. Try a set name." : total ? "" : "No exact match. The closest:");
    }
    const timer = setTimeout(() => void find().catch(() => {
      if (!controller.signal.aborted) setMessage("Search is unavailable. Try again in a moment.");
    }), 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, market]);
  return <div className="mt-3">
    <label className="block text-sm font-semibold">Add a sealed product
      <input type="search" value={query} autoComplete="off" maxLength={80} placeholder="Search by product or set name"
        className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-transparent px-3 text-base font-normal"
        onChange={e => {
          const value = e.currentTarget.value;
          if (value.trim() !== term) {
            setHits([]);
            setMessage(value.trim().length >= 2 ? "Searching…" : "");
          }
          setQuery(value);
        }} />
    </label>
    <span role="status" className="text-sm text-muted">{message}</span>
    {hits.length > 0 && <ul className="mt-2 divide-y rounded-xl border border-line px-3">
      {hits.map(p => {
        const added = lines.some(l => l.slug === p.slug);
        return <li key={p.slug}>
          <button type="button" disabled={added} className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm disabled:opacity-60"
            onClick={() => { add(p); setHits([]); setQuery(""); setMessage("Added " + p.name); }}>
            <span>{p.name}</span><strong className="shrink-0">{added ? "Added" : "+ Add"}</strong>
          </button>
        </li>;
      })}
    </ul>}
  </div>;
}
