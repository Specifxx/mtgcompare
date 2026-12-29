"use client";
// What the home page's scroll story and its tap-to-try searches need from this site: its link, the market on screen and its click event.
export { default as StoryLink } from "@/components/Link";
import { track } from "@/components/plans/plan-adapter";
import { useSoftRegion } from "@/components/RegionSuggest";

/** The page's own region, else the visitor's. */
export function useStoryKey(only?: string): string {
  const soft = useSoftRegion();
  return only ?? soft;
}

/** Counted with the rest of the home page: story:step:2, story:open, story:try:1. */
export const storyEvent = (k: string) => track("home_moving", { k: `story:${k}` });
