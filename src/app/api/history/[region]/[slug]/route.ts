import { isRegion, REGIONS } from "@/lib/regions";
import { readStoreHistory } from "@/lib/store-history";

// GET /api/history/<region>/<slug>: the full daily price history a Premium member's chart asks for (lib/history-access.ts; owner,
// 2026-12-30). The shops' own prices only (lib/store-history.ts): TCGplayer's, eBay's and Amazon's terms do not let their data be sold.
// Public prices we already publish, so the copy is the CDN's and says nothing about who asked; the lock is on the page, as for the Gold tools.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=21600, stale-while-revalidate=86400";
const headers = { "Cache-Control": "public, max-age=1800", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN, "X-Robots-Tag": "noindex" };

export async function GET(_req: Request, { params }: { params: { region: string; slug: string } }) {
  const h = isRegion(params.region) ? readStoreHistory() : null;
  const pts = h && isRegion(params.region) ? h.series[REGIONS[params.region].market]?.[params.slug] : undefined;
  if (!h || !pts) return Response.json({ error: "no history" }, { status: 404, headers });
  return Response.json({ through: h.through, pts }, { headers });
}
