import { homeLine } from "@/lib/home-line";
import { regionPicks } from "@/lib/picks";
import { isRegion, REGIONS } from "@/lib/regions";

// GET /api/picks/<region>: the landing page's region grid (lib/picks.ts). Rendered per request and kept by Vercel's CDN for a day
// (the data only changes with a release, which empties the CDN): one function invocation per region per release, never ISR.
// /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";

export async function GET(_req: Request, { params }: { params: { region: string } }) {
  if (!isRegion(params.region)) return Response.json({ error: "unknown region" }, { status: 404, headers: { "Cache-Control": CDN } });
  // `line`: the landing page's line under its headline, in the visitor's region (components/home/HomeLine.tsx).
  const [picks, line] = await Promise.all([regionPicks(params.region), homeLine(REGIONS[params.region]).catch(() => [])]);
  return Response.json(
    { region: params.region, picks, line },
    { headers: { "Cache-Control": "public, max-age=3600", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN } },
  );
}
