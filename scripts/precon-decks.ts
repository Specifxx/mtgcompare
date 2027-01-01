// What is inside each Commander precon (owner, 2027-01-01: "Same with MTG"; DECISIONS.md): MTGJSON's public deck files (mtgjson.com, free,
// no key), kept as TCGplayer product ids only. A deck joins one of our sealed products by the id of its sealed box, a card joins a price
// by its own id: never by name. Runs weekly in precon-decks.yml: a decklist never changes, only new decks arrive, so a deck we hold is
// not read again. A failed read keeps the file.
import fs from "node:fs";
import path from "node:path";
import { deckFromJson, type PreconFile } from "../src/lib/precons";

const OUT = path.join(process.cwd(), "data", "precons", "decks.json");
const API = "https://mtgjson.com/api/v5";
const headers = { "User-Agent": "MTGCompareBot/1.0 (+https://mtgcompare.app/methodology; weekly decklist read)", Accept: "application/json" };
async function get<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return ((await r.json()) as { data: T }).data;
}

interface Listed { fileName: string; name: string; type: string; releaseDate: string | null }
interface Sealed { uuid: string; identifiers?: { tcgplayerProductId?: string } }

async function main() {
  const held: PreconFile = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { readAt: "", decks: [] };
  const sets = await get<{ code: string; sealedProduct?: Sealed[] }[]>(`${API}/SetList.json`);
  const boxes = new Map<string, number>();
  for (const s of sets) for (const p of s.sealedProduct ?? []) if (Number(p.identifiers?.tcgplayerProductId)) boxes.set(p.uuid, Number(p.identifiers!.tcgplayerProductId));
  const list = (await get<Listed[]>(`${API}/DeckList.json`)).filter((d) => d.type === "Commander Deck");
  console.log(`${boxes.size} sealed products with a TCGplayer id, ${list.length} Commander decks`);
  if (boxes.size < 500 || list.length < 100) throw new Error("MTGJSON's lists came back short: nothing written");
  const have = new Map(held.decks.map((d) => [d.file, d]));
  let read = 0, failed = 0;
  for (const d of list) {
    // A deck whose every card has an id is final; one with gaps is asked again (new ids arrive after release).
    const old = have.get(d.fileName);
    if (old && !old.miss) continue;
    try {
      const deck = deckFromJson(d.fileName, await get(`${API}/decks/${d.fileName}.json`), boxes);
      if (deck) have.set(d.fileName, deck);
      else console.log(`no sealed box id or not 100 cards: ${d.fileName}`);
      read++;
    } catch (e) {
      failed++;
      console.log(String(e));
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  const decks = [...have.values()].sort((a, b) => (b.released ?? "").localeCompare(a.released ?? "") || a.file.localeCompare(b.file));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `{"readAt":"${new Date().toISOString()}","decks":[\n${decks.map((d) => JSON.stringify(d)).join(",\n")}\n]}\n`);
  console.log(`${decks.length} decks kept, ${read} read, ${failed} failed, ${decks.filter((d) => d.miss).length} with cards that have no id`);
  if (failed > 10) process.exitCode = 1;
}
void main();
