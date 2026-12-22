"use client";

// The landing page's line under the headline (lib/home-line.ts): what the box most shoppers want costs today, then what the site is.
// The server HTML says it for the default region (the US), so a crawler or an assistant reads it too; in the browser it follows the
// visitor's region like the product grid below, on the same request (lib/picks-client.ts). Two lines are held from 640px up (below that
// the hero hides it, globals.css), so the change moves nothing.
import { useEffect, useState, type ReactNode } from "react";
import { AnswerParts } from "@/components/AnswerLine";
import { riseAt } from "@/components/home/Hero";
import { useSoftRegion } from "@/components/RegionSuggest";
import type { Part } from "@/lib/answer-lines";
import { picksFor } from "@/lib/picks-client";
import { X_DEFAULT_REGION, type Region } from "@/lib/regions";

export function HomeLine({ initial, children }: { initial: Part[]; children: ReactNode }) {
  const region = useSoftRegion();
  const [line, setLine] = useState<{ region: Region; parts: Part[] }>({ region: X_DEFAULT_REGION, parts: initial });
  useEffect(() => {
    if (line.region === region) return;
    let live = true;
    void picksFor(region).then((j) => live && setLine({ region, parts: j.line }));
    return () => {
      live = false;
    };
  }, [region, line.region]);
  return (
    <p className="hero-sub rise sm:min-h-14 sm:max-w-3xl" style={riseAt(1)} data-answer="">
      <AnswerParts parts={line.parts} /> {children}
    </p>
  );
}
