"use client";

// This site's side of the events kit: its region and its click counter (its look is ./look.ts).
import { track as send } from "@/lib/vault";
import { useSoftRegion } from "@/components/RegionSuggest";
import type { Region } from "@/lib/events/kit";

export const SITE_TAG = "mtgcompare.app";
export const track = (name: string, params: Record<string, string>) => send(name, params);
const REGIONS: Record<string, Region> = { us: "US", ca: "CA", uk: "UK", au: "AU", nz: "AU", eu: "EU", sg: "SG" };
export function useVisitorRegion(): Region {
  return REGIONS[useSoftRegion()] ?? "US";
}
