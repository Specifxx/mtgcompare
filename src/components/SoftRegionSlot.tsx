"use client";

import type { ReactNode } from "react";
import type { Region } from "@/lib/regions";
import { useSoftRegion } from "./RegionSuggest";

/**
 * One of several server-rendered blocks, the one for the visitor's region (the landing page is shared by every region). The server's HTML
 * holds the default region's; a region with no block shows nothing rather than another region's prices under its name.
 */
export function SoftRegionSlot({ slots }: { slots: Partial<Record<Region, ReactNode>> }) {
  const region = useSoftRegion();
  return <>{slots[region] ?? null}</>;
}
