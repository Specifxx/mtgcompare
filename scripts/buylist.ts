// What Card Kingdom pays for each Magic single we have a page for (src/lib/buylist.ts). GitHub Actions only (card-prices.yml, after
// the card import; the cloud sandbox cannot reach either host). Two public files, each read once:
//   1. Card Kingdom's price list, api.cardkingdom.com/api/v2/pricelist (its robots.txt allows every path).
//   2. Scryfall's bulk "default_cards" file (printing -> TCGplayer id), found through the bulk-data LIST and streamed, never held
//      whole. Scryfall moved its bulk files to JSON Lines (`jsonl_download_uri`); TCG Singles DB's copy only knew `download_uri`, so
//      its buylist never ran once and nobody noticed (tcgsinglesdb, 18 Nov to 8 Dec 2026). The error names what came back.
// Writes data/buylist/sets/<set>.json and data/buylist/meta.json. A failed read leaves yesterday's files and meta.readAt untouched
// (pages stop showing them after BUY_MAX_AGE_HOURS) and exits non-zero so the step shows red; the card commit still goes ahead.
import fs from "node:fs";
import path from "node:path";
import type { SetFile } from "../src/lib/cards";
import { JsonArraySplitter, matchCk, sortBuyRows, type BuyCard, type BuylistFile, type BuylistMeta, type BuyRow, type CkRow } from "../src/lib/buylist";

const DATA = process.env.MTG_DATA_DIR || path.join(process.cwd(), "data");
const OUT = path.join(DATA, "buylist");
const UA = "MTGCompareBot/1.0 (+https://mtgcompare.app/methodology; daily buylist read)";
const headers = { "User-Agent": UA, Accept: "application/json" };

const readJson = <T>(f: string, fb: T): T => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8")) as T;
  } catch {
    return fb;
  }
};
const writeJson = (f: string, v: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(v) + "\n");
};

function catalogue(): Map<number, BuyCard> {
  const m = new Map<number, BuyCard>();
  const dir = path.join(DATA, "cards", "sets");
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!f.endsWith(".json")) continue;
    const set = f.slice(0, -5);
    for (const c of readJson<SetFile>(path.join(dir, f), { slug: set, cards: [] }).cards) {
      const p: BuyCard["p"] = {};
      if (c.p[0]) p.Normal = c.p[0];
      if (c.p[1]) p.Foil = c.p[1];
      m.set(c.id, { set, slug: c.s, p });
    }
  }
  return m;
}

async function scryfallMap(): Promise<Map<string, number>> {
  const list = (await (await fetch("https://api.scryfall.com/bulk-data", { headers, signal: AbortSignal.timeout(30_000) })).json()) as {
    data?: Record<string, unknown>[];
    details?: string;
  };
  const entry = list.data?.find((d) => d.type === "default_cards");
  // Scryfall now publishes the bulk files as JSON Lines (`jsonl_download_uri`, one card a line, often gzipped); the old JSON array
  // (`download_uri`) is read when it is the one offered. This is why TCG Singles DB's read failed from its first day.
  const jsonl = typeof entry?.jsonl_download_uri === "string" ? entry.jsonl_download_uri : null;
  const array = typeof entry?.download_uri === "string" ? entry.download_uri : null;
  if (!jsonl && !array) {
    const seen = (list.data ?? []).map((d) => `${String(d.type)}[${Object.keys(d).join(",")}]`).join(" ");
    throw new Error(`Scryfall: no default_cards file in the bulk-data list (${list.details ?? seen.slice(0, 600)})`);
  }
  const uri = (jsonl ?? array)!;
  const res = await fetch(uri, { headers: { ...headers, Accept: "*/*" }, signal: AbortSignal.timeout(15 * 60_000) });
  if (!res.ok || !res.body) throw new Error(`Scryfall bulk: HTTP ${res.status}`);
  const gz = /\.gz(\?|$)/.test(uri) || /gzip/.test(res.headers.get("content-type") ?? "");
  const body = gz ? (res.body as unknown as ReadableStream<Uint8Array>).pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>) : (res.body as unknown as ReadableStream<Uint8Array>);
  const map = new Map<string, number>();
  const take = (text: string) => {
    try {
      const o = JSON.parse(text) as { id?: string; tcgplayer_id?: number };
      if (o.id && Number.isInteger(o.tcgplayer_id)) map.set(o.id, o.tcgplayer_id!);
    } catch {
      // One unreadable object is skipped, never guessed.
    }
  };
  const dec = new TextDecoder();
  if (jsonl) {
    let rest = "";
    for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
      const lines = (rest + dec.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop() ?? "";
      for (const l of lines) if (l.trim()) take(l);
    }
    rest += dec.decode();
    if (rest.trim()) take(rest);
  } else {
    const split = new JsonArraySplitter(take);
    for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) split.push(dec.decode(chunk, { stream: true }));
    split.push(dec.decode());
  }
  return map;
}

async function main() {
  const cards = catalogue();
  if (!cards.size) throw new Error("no Magic card catalogue in data/cards/sets");
  const res = await fetch("https://api.cardkingdom.com/api/v2/pricelist", { headers, signal: AbortSignal.timeout(120_000) });
  if (res.status === 401 || res.status === 403 || res.status === 429) throw new Error(`Card Kingdom refused the read (HTTP ${res.status}); not retried`);
  if (!res.ok) throw new Error(`Card Kingdom: HTTP ${res.status}`);
  const list = (await res.json()) as { data?: CkRow[] };
  if (!list.data?.length) throw new Error("Card Kingdom: empty price list");
  const tcg = await scryfallMap();
  if (tcg.size < 50_000) throw new Error(`Scryfall: only ${tcg.size} printings with a TCGplayer id`);

  const bySet = new Map<string, Map<string, BuyRow[]>>();
  const refused: Record<string, number> = {};
  let matched = 0;
  for (const r of list.data) {
    const m = matchCk(r, tcg, cards);
    if ("refuse" in m) {
      refused[m.refuse] = (refused[m.refuse] ?? 0) + 1;
      continue;
    }
    matched++;
    const s = bySet.get(m.set) ?? new Map<string, BuyRow[]>();
    s.set(m.slug, [...(s.get(m.slug) ?? []), m.row]);
    bySet.set(m.set, s);
  }
  if (matched < 1000) throw new Error(`Card Kingdom: only ${matched} rows matched (refused ${JSON.stringify(refused)})`);

  // Card Kingdom's list is read whole, so today's files replace yesterday's.
  const dir = path.join(OUT, "sets");
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [set, rows] of bySet) {
    const file: BuylistFile = {};
    for (const [slug, r] of [...rows].sort((a, b) => a[0].localeCompare(b[0]))) file[slug] = sortBuyRows(r);
    writeJson(path.join(dir, `${set}.json`), file);
  }
  const meta: BuylistMeta = { readAt: new Date().toISOString(), rows: list.data.length, matched, refused };
  writeJson(path.join(OUT, "meta.json"), meta);
  console.log(`[buylist] Card Kingdom: ${list.data.length} rows, ${matched} matched in ${bySet.size} sets; Scryfall ${tcg.size} ids; refused ${JSON.stringify(refused)}`);
}

main().catch((e) => {
  console.error(`[buylist] ${(e as Error).message}`);
  process.exit(1);
});
