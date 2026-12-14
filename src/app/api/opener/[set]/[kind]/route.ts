import { openerView } from "@/lib/box-ev/opener";
import { SET_BY_SLUG } from "@/lib/sets";

// GET /api/opener/<set slug>/<play|collector>: the pack opener's odds and card prices (lib/box-ev/opener.ts), fetched only when a
// visitor taps "Open a virtual pack" on a product page, so the page's own HTML stays as light as it was. Kept by Vercel's CDN for a
// day (the data changes only with a release, which empties the CDN): one function call per set and kind per release, never ISR.
// /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";
const HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "CDN-Cache-Control": CDN,
  "Vercel-CDN-Cache-Control": CDN,
};

export async function GET(_req: Request, { params }: { params: { set: string; kind: string } }) {
  const set = SET_BY_SLUG.get(params.set);
  const type = params.kind === "play" ? "Play Booster Pack" : params.kind === "collector" ? "Collector Booster Pack" : null;
  const view = set && type ? openerView(set.code, type) : null;
  if (!view) return Response.json({ error: "no odds for that set" }, { status: 404, headers: HEADERS });
  return Response.json(view, { headers: HEADERS });
}
