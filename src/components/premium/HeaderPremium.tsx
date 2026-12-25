"use client";

import { PremiumMenu } from "@/components/plans/PremiumMenu";
import { useSoftRegion } from "@/components/RegionSuggest";
import type { Region } from "@/lib/regions";

/** The header's Premium drop-down (owner, 2026-12-25), linking to the page's region, or the visitor's own on a page with none. */
export function HeaderPremium({ region, className }: { region: Region | null; className?: string }) {
  const soft = useSoftRegion();
  return <PremiumMenu region={region ?? soft} className={className} />;
}
