"use client";

import { PremiumMenu } from "@/components/plans/PremiumMenu";
import { useSoftRegion } from "@/components/RegionSuggest";
import type { Region } from "@/lib/regions";

/** The header's Premium drop-down (owner, 2026-12-25), linking to the page's region, or the visitor's own on a page with none. `compact`: the star alone, for phones. */
export function HeaderPremium({ region, className, compact }: { region: Region | null; className?: string; compact?: boolean }) {
  const soft = useSoftRegion();
  return <PremiumMenu region={region ?? soft} className={className} compact={compact} />;
}
