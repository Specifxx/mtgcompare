import { rarityName, readSet, setBySlug } from "@/lib/cards";
import { checklistCsv } from "@/lib/set-checklist";

// /card-prices/<set>/checklist.csv: the set as a file to tick off. Kept a day by the CDN with the pages beside it (next.config.js).
export const dynamic = "force-dynamic";

export function GET(_req: Request, { params }: { params: { set: string } }) {
  const set = setBySlug(params.set);
  const cards = set ? readSet(set.slug) : [];
  if (!set || !cards.length) return new Response("No such set.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(checklistCsv(cards.map((c) => ({ number: c.no, name: c.n, rarity: rarityName(c.r) }))), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="magic-${set.slug}-checklist.csv"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
