import { SITE_URL } from "@/lib/site";
import { oldCardNameTarget, readSearch } from "@/lib/cards";

// /cards/name/<name>, the old singles site's card-name page (until 2026-10-21), still on Google's page 1 for a few names. next.config.js
// rewrites it here (a rewrite matches case-insensitively, as the redirect rule that lets it through does, so /cards/Name/Bedlam lands
// here too and never 404s). A permanent redirect to that card's own page today (lib/cards.ts oldCardNameTarget), or the card search
// for its words. It depends only on its URL and the day's data, so the CDN keeps each answer a day, set here as the sibling
// /api/cards/search route does. With no card data at all it answers a short temporary redirect, so a broken deploy is never cached
// as a permanent one.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";

export function GET(_req: Request, { params }: { params: { name: string } }) {
  let name = params.name;
  try {
    name = decodeURIComponent(name);
  } catch {
    // A malformed escape: the slug check in oldCardNameTarget sends it to the card hub.
  }
  const rows = readSearch();
  const to = `${SITE_URL}${oldCardNameTarget(rows, name.toLowerCase())}`;
  if (rows.length === 0) return new Response(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
  return new Response(null, {
    status: 301,
    headers: { Location: to, "Cache-Control": "public, max-age=3600", "CDN-Cache-Control": CDN, "Vercel-CDN-Cache-Control": CDN },
  });
}
