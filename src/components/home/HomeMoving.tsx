import { readGold } from "@/lib/gold-file";
import { movingBoards, type MovingData } from "@/lib/home-moving";
import { REGIONS, type Region } from "@/lib/regions";
import { MovingBoards } from "./MovingBoards";

/**
 * The home pages' one section of moving prices (owner, 2026-12-28: "have all of that inside the see what's moving before you buy … and get rid
 * of the need to have multiple of the same thing"). It took the place of the Premium block and "What changed this week", and leads the page
 * under the ads. Prepared files and what the page already read, no query of its own. The landing page passes every region's data and the
 * browser picks one.
 */
export function HomeMoving({ data, region, className }: { data: Partial<Record<Region, Omit<MovingData, "gold">>>; region?: Region; className?: string }) {
  const byRegion = Object.fromEntries((Object.keys(data) as Region[]).map((k) => [k, movingBoards(REGIONS[k], { gold: readGold(REGIONS[k].market), ...data[k]! })]));
  return (
    <div className={className}>
      <MovingBoards byRegion={byRegion} region={region} />
    </div>
  );
}
