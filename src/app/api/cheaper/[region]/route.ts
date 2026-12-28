import { cheaperList } from "@/lib/cheaper-server";
import { isRegion } from "@/lib/regions";

// GET /api/cheaper/<region>: { finds }: real eBay and TCGplayer listings clearly under the cheapest shop (lib/cheaper-find.ts), for the
// "Suggested for you" panel. The same answer for everybody, kept by the CDN six hours; the browser drops a listing read more than 36
// hours ago. /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=21600, stale-while-revalidate=3600";
const headers = { "Cache-Control": "public, max-age=600", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN };

export async function GET(_req: Request, { params }: { params: { region: string } }) {
  if (!isRegion(params.region)) return Response.json({ finds: [] }, { status: 404, headers });
  return Response.json({ finds: await cheaperList(params.region) }, { headers });
}
