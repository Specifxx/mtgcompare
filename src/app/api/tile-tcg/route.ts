import { tileTcgOffers } from "@/lib/data";
import { packTileTcg } from "@/lib/tile-tcg";

// GET /api/tile-tcg: every in-stock TCGplayer offer, `slug → [US cents, product id]`, for the test kit's tt1 tile line
// (components/TileTcg.tsx; lib/xp.ts). Only a browser in tt1's "on" arm in the US asks. A request-time read of the public files, kept
// six hours by the CDN; a failed read answers an empty map (no tile shows the line). /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await tileTcgOffers().catch(() => []);
  return Response.json({ v: 1, t: packTileTcg(rows) }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
}
