// Reads every card shown so far of the sets about to come out (lib/launch-cards.ts LAUNCHES) from Scryfall's public API into
// data/launch/<slug>.json. Run daily by card-prices.yml; a failed or empty read keeps yesterday's file. `--from <file>...` builds from
// saved API answers instead of the network.
import fs from "node:fs";
import path from "node:path";
import { LAUNCHES, launchRows, type LaunchRow, type ScryfallCard } from "../src/lib/launch-cards";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readScryfall(set: string): Promise<ScryfallCard[]> {
  const out: ScryfallCard[] = [];
  let url: string | undefined = `https://api.scryfall.com/cards/search?q=set%3A${set}&unique=prints&include_extras=true&order=set`;
  while (url) {
    const res: Response = await fetch(url, { headers: { "User-Agent": "MTGCompare/1.0 (card gallery)", Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
    if (res.status === 404) return out; // no card of the set shown yet
    if (!res.ok) throw new Error(`Scryfall ${set}: ${res.status}`);
    const page = (await res.json()) as { data: ScryfallCard[]; has_more: boolean; next_page?: string };
    out.push(...page.data);
    url = page.has_more ? page.next_page : undefined;
    await wait(300);
  }
  return out;
}

async function main() {
  const from = process.argv.includes("--from") ? process.argv.slice(process.argv.indexOf("--from") + 1) : null;
  const today = new Date().toISOString().slice(0, 10);
  let failed = 0;
  for (const l of LAUNCHES) {
    if (today > l.until) continue;
    const file = path.join("data", "launch", `${l.slug}.json`);
    const before: LaunchRow[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).cards : [];
    try {
      const cards = from ? from.flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")).data as ScryfallCard[]) : (await Promise.all(l.sets.map(readScryfall))).flat();
      // The Commander decks' lists are mostly reprints everyone has seen: once they are out in full, only their new cards.
      const decks = cards.filter((c) => c.set !== l.sets[0]);
      const kept = decks.length > 60 ? cards.filter((c) => c.set === l.sets[0] || !c.reprint) : cards;
      const rows = launchRows(kept, before, today);
      if (rows.length < before.length * 0.8) throw new Error(`${rows.length} cards, ${before.length} yesterday: kept yesterday's`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify({ readAt: new Date().toISOString(), cards: rows }, null, 1)}\n`);
      console.log(`${l.slug}: ${rows.length} pictures of ${new Set(rows.map((r) => r.name)).size} cards (${before.length} before)`);
    } catch (e) {
      failed++;
      console.error(`${l.slug}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (failed) process.exitCode = 1;
}

void main();
