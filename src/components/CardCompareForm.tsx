"use client";
// The card comparison's search (/card-prices/compare): a plain GET form that works without script; with it, the site's own card search
// (/api/cards/search, one CDN copy per query) offers the names as you type.
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { plainName } from "@/lib/deck";

export function CardCompareForm({ q = "", className = "" }: { q?: string; className?: string }) {
  const [text, setText] = useState(q);
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const t = text.trim();
    if (t.length < 3 || t === q || names.includes(t)) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      fetch(`/api/cards/search?q=${encodeURIComponent(t)}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((a: { hits?: { n: string }[] } | null) => a?.hits && setNames([...new Set(a.hits.map((h) => plainName(h.n)))]))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [text, q, names]);
  return (
    <form action="/card-prices/compare" method="get" role="search" aria-label="Compare a card's prices" className={`flex items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-4 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15 ${className}`}>
      <Icon name="search" size={18} className="shrink-0 text-faint" />
      <input name="card" type="search" list="compare-names" autoComplete="off" required value={text} onChange={(e) => setText(e.target.value)} placeholder="Card name, or FDN 101" aria-label="Card name, or set code and number" className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-faint focus-visible:outline-none" />
      <datalist id="compare-names">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <button type="submit" className="btn-primary min-h-10 px-5">
        Compare
      </button>
    </form>
  );
}
