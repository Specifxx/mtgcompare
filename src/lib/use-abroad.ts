"use client";

import { useEffect, useState } from "react";
import { loadIndex } from "./index-client";
import type { Region } from "./regions";

// A search nothing in the visitor's own region matches ("dominaria united" in Singapore, where no store lists it): the United States
// has the longest list, so the page says how many products match there and links to them.
// Asked only after a miss, once the words have stood still, and answered in the browser from the US index (lib/index-client.ts).

export const ABROAD: Region = "us";

/** How many products match `term` in the United States once nothing here does; null until that is known, and when it isn't asked. */
export function useAbroad(region: Region, term: string, miss: boolean): number | null {
  const [found, setFound] = useState<{ term: string; total: number } | null>(null);
  const ask = miss && region !== ABROAD ? term : "";
  useEffect(() => {
    if (!ask) return;
    let live = true;
    const t = window.setTimeout(() => {
      Promise.all([import("./search-index"), loadIndex(ABROAD)]).then(
        ([{ rankSearch }, us]) => live && setFound({ term: ask, total: rankSearch(us.cards, ask, 0).total }),
        () => live && setFound({ term: ask, total: 0 }),
      );
    }, 400);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [ask]);
  return ask && found?.term === ask ? found.total : null;
}
