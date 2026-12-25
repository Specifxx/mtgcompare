"use client";

import { useEffect, useState } from "react";
import type { Pick } from "@/lib/picks";
import { picksFor } from "@/lib/picks-client";
import { X_DEFAULT_REGION, type Region } from "@/lib/regions";
import { useSoftRegion } from "../RegionSuggest";
import { HeroHand } from "./HeroHand";

/**
 * The landing page's hand of products, in the visitor's region: the server's HTML holds the default region's, and it moves with the grid below
 * it on that grid's own request (lib/picks-client.ts). Prices are never shown under another region's name: until the answer is in, the hand
 * stays the default region's.
 */
export function SoftHeroHand({ initial }: { initial: Pick[] }) {
  const region = useSoftRegion();
  const [shown, setShown] = useState<{ region: Region; list: Pick[] }>({ region: X_DEFAULT_REGION, list: initial });
  useEffect(() => {
    if (shown.region === region) return;
    let live = true;
    picksFor(region).then(({ picks }) => {
      if (live && picks.length) setShown({ region, list: picks });
    });
    return () => {
      live = false;
    };
  }, [region, shown.region]);
  return <HeroHand items={shown.list} region={shown.region} />;
}
