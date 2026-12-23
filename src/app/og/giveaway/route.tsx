import { giveawayCard } from "@/lib/og/giveaway-card";
import { plateData } from "@/lib/og/photo-card";
import { currentGiveaway, sydneyDate } from "@/lib/giveaway";
import { drawablePhoto } from "@/lib/images";

// /og/giveaway: the share card of /giveaway (owner, 2026-12-17: the Reddit and Discord thumbnail). The current round's prize photo,
// drawn per request and held a day by the CDN (the prize changes only when a round does); a photo that cannot be fetched or drawn leaves the card
// without it and is held one minute, so Reddit's crawler (which freezes the first thumbnail) is retried. No request is read.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";
const MISSED = "public, s-maxage=60";

export async function GET() {
  const g = currentGiveaway();
  const photo = drawablePhoto(g.imageUrl) ? await plateData(g.imageUrl) : null;
  const prize = g.title.replace(/^Win (a |an |the )?/i, "");
  const closes = `Closes ${sydneyDate(g.closesAt)}`;
  const shown = photo ? await giveawayCard({ photo, prize, closes }).catch(() => null) : null;
  const res = shown ?? (await giveawayCard({ photo: null, prize, closes }));
  const missed = drawablePhoto(g.imageUrl) && !shown;
  res.headers.set("Cache-Control", missed ? "public, max-age=60" : "public, max-age=3600");
  res.headers.set("CDN-Cache-Control", missed ? MISSED : CDN);
  res.headers.set("Vercel-CDN-Cache-Control", missed ? MISSED : CDN);
  return res;
}
