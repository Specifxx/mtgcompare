import { deckPrices } from "@/lib/deck-index";
import { MAX_TEXT, parseDeck } from "@/lib/deck";

// POST /api/cards/deck {list}: the deck price checker (lib/deck.ts). Priced from the committed card files, never a database. Nothing
// pasted is stored or logged. /api/ is disallowed in robots.txt.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (Number(req.headers.get("content-length") ?? 0) > MAX_TEXT * 4) return Response.json({ error: "too long" }, { status: 413, headers });
  let list: unknown;
  try {
    list = ((await req.json()) as { list?: unknown } | null)?.list;
  } catch {
    list = null;
  }
  if (typeof list !== "string" || !list.trim()) return Response.json({ error: "no list" }, { status: 400, headers });
  const { lines, skipped, cut } = parseDeck(list);
  return Response.json({ ...deckPrices(lines), skipped: skipped.slice(0, 20), cut }, { headers });
}
