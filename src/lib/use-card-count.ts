"use client";

import { useEffect, useState } from "react";

// A search no sealed product matches is often a single card's name ("sol ring"): the browse page then says how many cards match and
// links to them. Asked only after a miss, once the words have stood still, from the search box's own CDN-cached /api/cards/search.

/** How many single cards match `term` once no product does; null until that is known, and when it isn't asked. */
export function useCardCount(term: string, miss: boolean): number | null {
  const [found, setFound] = useState<{ term: string; total: number } | null>(null);
  const ask = miss && term.length >= 3 ? term : "";
  useEffect(() => {
    if (!ask) return;
    const ctl = new AbortController();
    const answer = (total: number) => {
      if (!ctl.signal.aborted) setFound({ term: ask, total });
    };
    const t = window.setTimeout(() => {
      fetch(`/api/cards/search?q=${encodeURIComponent(ask.toLowerCase())}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { total?: number } | null) => answer(j?.total ?? 0), () => answer(0));
    }, 400);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [ask]);
  return ask && found?.term === ask ? found.total : null;
}
