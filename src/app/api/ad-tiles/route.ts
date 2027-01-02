import { boxFirstTiles, hotSingleTiles, railTcgplayerTiles, withSingles, type TcgplayerTile } from "@/lib/data";

// GET /api/ad-tiles: the TCGplayer products for the strip under the title (components/TitleAds.tsx) on pages with no region of their own
// (the collection, the shortlist, alerts, events): their layout hands down no tiles, so until 2 January 2027 the strip there was an
// empty box. The same picks as the region layout's rail. A request-time read, kept six hours by the CDN; a failed read answers none.
export const dynamic = "force-dynamic";

export async function GET() {
  const pool = (await railTcgplayerTiles(120).catch((): TcgplayerTile[] => [])).slice(0, 30);
  const rail = withSingles(boxFirstTiles(pool, 20), hotSingleTiles(pool));
  return Response.json({ rail }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
}
