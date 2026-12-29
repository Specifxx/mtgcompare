import { buildCollectionPrices } from "@/lib/price-api";

// What /collection values a member's items by (lib/price-api.ts). A static file for our own pages: no other origin may read it, and
// search engines are told to leave it out. The file anyone may reuse is /prices.json, which holds independent stores' prices only.
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(buildCollectionPrices()), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, s-maxage=86400", "X-Robots-Tag": "noindex" },
  });
}
