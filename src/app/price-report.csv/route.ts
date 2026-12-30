import { loadPriceReport, reportCsv } from "@/lib/price-report";
import { SITE_URL } from "@/lib/site";

// The price report's table as a file (lib/price-report.ts). Rendered from the live prices like the page, held by the CDN and purged by
// each import (next.config.js CDN_PAGES). Open to every origin: it is there to be reused.
export const dynamic = "force-dynamic";

export async function GET() {
  const r = await loadPriceReport();
  if (!r) return new Response("No price history to read.\n", { status: 503, headers: { "Vercel-CDN-Cache-Control": "no-store" } });
  return new Response(reportCsv(r, SITE_URL), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `inline; filename="magic-sealed-prices-${r.through}.csv"`, "Access-Control-Allow-Origin": "*" },
  });
}
