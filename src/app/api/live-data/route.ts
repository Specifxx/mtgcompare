import { NextResponse } from "next/server";
import { ensureLiveData, liveStatus, purgeIfNew } from "@/lib/public-data/live";

// Which price snapshot the live site serves (src/lib/public-data/live.ts), for freshness.yml and the ops checks, and the
// workflows' "new prices are published" ping: ?purge=1 loads the newest snapshot now and marks the CDN's pages stale so they
// re-render with it on their next visit. Never cached: it answers what THIS instance serves, right now. No secret needed: a purge
// only happens for a snapshot published in the last 90 minutes, once per snapshot per instance.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const purge = new URL(req.url).searchParams.get("purge") === "1";
  await ensureLiveData({ force: purge });
  const purged = purge ? await purgeIfNew() : undefined;
  return NextResponse.json({ ...liveStatus(), ...(purged ? { purged } : {}) }, { headers: { "Cache-Control": "no-store" } });
}
