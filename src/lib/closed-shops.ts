// The shops a visitor cannot order from, as RiftCompare finds them (2026-12-22): once a day it opens the home page and shipping policy of
// every shop on every card and wargame site and publishes the ones whose own words say they take no orders, or post none (TCGEmpire
// scripts/closed-shops.ts, its `closed-shops` branch). Our own check (demoteShopsThatPostNothing, lib/importer.ts) opens one product page a
// shop and knows a few wordings; this list knows more of them. An entry over 72 hours old is forgotten, and a list that cannot be read
// closes nobody. Script-side only: never import from src/app.
const LIST_URL = "https://raw.githubusercontent.com/Specifxx/TCGEmpire/closed-shops/closed-shops.json";
const MAX_AGE_MS = 72 * 3_600_000;

async function readList(): Promise<unknown> {
  const r = await fetch(LIST_URL, { signal: AbortSignal.timeout(15_000) });
  return r.ok ? r.json() : null;
}

/** Host -> the shop's own words, for the listed shops that post no sealed product. (An entry names what a shop posts all the same: Game Grid
 *  Lehi posts single cards only.) */
export async function closedHosts(now = new Date(), read: () => Promise<unknown> = readList): Promise<Map<string, string>> {
  const file = (await read().catch(() => null)) as { shops?: Record<string, { at: string; says: string; posts?: string[] }> } | null;
  const closed = Object.entries(file?.shops ?? {}).filter(([, s]) => now.getTime() - Date.parse(s.at) <= MAX_AGE_MS && !s.posts?.includes("sealed"));
  return new Map(closed.map(([host, s]) => [host, s.says]));
}
