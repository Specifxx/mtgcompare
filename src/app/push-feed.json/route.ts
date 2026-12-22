import { buildPushFeed } from "@/lib/push-feed";

// Rendered per request, held by the CDN like the pages (next.config.js CDN_PAGES) and purged by every import; reads no cookie or header.
export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(JSON.stringify(await buildPushFeed()), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
