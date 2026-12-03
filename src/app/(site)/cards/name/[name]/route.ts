import { SITE_URL } from "@/lib/site";
import { oldCardNameTarget, readSearch } from "@/lib/cards";

// GET /cards/name/<name>: the old singles site's card-name page (until 2026-10-21), still on Google's page 1 for a few names. A
// permanent redirect to that card's own page today (lib/cards.ts oldCardNameTarget), or the card search for its words. It depends only
// on its URL and the day's data, so the CDN keeps each answer a day; every other /cards URL still 301s to sealed (next.config.js).
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";

export function GET(_req: Request, { params }: { params: { name: string } }) {
  let name = params.name;
  try {
    name = decodeURIComponent(name);
  } catch {
    // A malformed escape: the slug check in oldCardNameTarget sends it to the card hub.
  }
  const to = oldCardNameTarget(readSearch(), name.toLowerCase());
  return new Response(null, {
    status: 301,
    headers: { Location: `${SITE_URL}${to}`, "Cache-Control": "public, max-age=3600", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN },
  });
}
