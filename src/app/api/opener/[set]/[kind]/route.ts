import { packData } from "@/lib/box-ev/opener";
import { SET_BY_SLUG } from "@/lib/sets";

// GET /api/opener/<set slug>/<play|collector>: the pack opener's cards, odds and prices (lib/box-ev/opener.ts), fetched only when the
// opener comes near the screen, so the page's own HTML stays light. Kept by Vercel's CDN for a day (the data changes only with a
// release, which empties the CDN): one function call per set and kind per release, never ISR. /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";
const HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "CDN-Cache-Control": CDN,
  "Vercel-CDN-Cache-Control": CDN,
};

export async function GET(_req: Request, { params }: { params: { set: string; kind: string } }) {
  const set = SET_BY_SLUG.get(params.set);
  const data = set && (params.kind === "play" || params.kind === "collector") ? packData(set.code, params.kind) : null;
  if (!data) return Response.json({ error: "no odds for that set" }, { status: 404, headers: HEADERS });
  return Response.json(data, { headers: HEADERS });
}
