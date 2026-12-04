import { NextResponse } from "next/server";
import { ensureLiveData, ensureSnapshot, liveStatus, purgeIfNew } from "@/lib/public-data/live";

// Which price snapshot the live site serves (src/lib/public-data/live.ts), for freshness.yml and the ops checks, and the
// workflows' "new prices are published" ping: ?purge=1 loads the newest snapshot now and marks the CDN's pages stale so they
// re-render with it on their next visit. Never cached: it answers what THIS instance serves, right now. No secret needed: a purge
// only happens for the snapshot this instance serves, published in the last 90 minutes, once per snapshot per instance.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const purge = q.get("purge") === "1";
  const gen = q.get("gen") ?? undefined;
  const stamp = q.get("stamp");
  // The publish names its snapshot: load it directly (GitHub's raw CDN can serve the old manifest for minutes), then purge.
  if (purge && gen && stamp) await ensureSnapshot(stamp, gen);
  else await ensureLiveData({ force: purge });
  const purged = purge ? await purgeIfNew(gen) : undefined;
  return NextResponse.json({ ...liveStatus(), ...(purged ? { purged } : {}) }, { headers: { "Cache-Control": "no-store" } });
}
