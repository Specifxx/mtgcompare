import { NextResponse } from "next/server";
import { readGold } from "@/lib/gold-file";

export const dynamic = "force-dynamic";

// One market's prepared Gold file (lib/gold-tools.ts), read by a member's browser once per tool page. Public store prices we
// already publish, so the copy is the CDN's and carries nothing about who asked; the lock is on the page.
export async function GET(_req: Request, { params }: { params: { market: string } }) {
  const file = readGold(params.market.toUpperCase());
  const cdn = "public, s-maxage=21600, stale-while-revalidate=86400";
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Vercel-CDN-Cache-Control": cdn, "Cache-Control": "public, max-age=0" } });
  return NextResponse.json(file, { headers: { "Vercel-CDN-Cache-Control": cdn, "Cache-Control": "public, max-age=1800", "X-Robots-Tag": "noindex" } });
}
