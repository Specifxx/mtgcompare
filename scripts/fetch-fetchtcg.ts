/**
 * In every build (owner, 2026-12-17: Fetch TCG on more sites): pull Fetch TCG's Australian and New Zealand partner feeds
 * and keep Magic singles only, in data/fetch-live/<au|nz>.json (git-ignored: Fetch's terms forbid passing the feed on, and
 * data/ is public with the source). Never fatal: with no key or on any error the card page shows no Fetch row.
 * FETCH_TCG_API_KEY is a Vercel Production variable and a GitHub Actions secret; never printed.
 *
 * Fetch's own id for Magic is not written anywhere we can read, so the feed's game whose set names are most often ours
 * (data/cards/sets.json, TCGplayer's names) is taken, and only when at least half its in-stock listings sit in a set we know.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cents, normName, pickCondition, pickGame, type FetchLiveCard } from "../src/lib/fetchtcg";

const OUT_DIR = "data/fetch-live";

interface Product {
  gameId: string; name: string; number: string; set: string; finish: string; url: string;
  conditions: { condition: string; price: number }[]; stock: number; availability: string;
}

function ourSets(): Set<string> {
  try {
    const f = JSON.parse(readFileSync("data/cards/sets.json", "utf8")) as { sets?: { name: string }[] };
    return new Set((f.sets ?? []).map((s) => normName(s.name)));
  } catch {
    return new Set();
  }
}

async function one(market: "au" | "nz", key: string, sets: Set<string>) {
  const currency = market === "au" ? "AUD" : "NZD";
  const res = await fetch(`https://api.fetchtcg.com/partner-feed/${market}.json`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const f = (await res.json()) as { currency?: string; products?: Product[] };
  if (f.currency !== currency || !Array.isArray(f.products)) throw new Error("unexpected shape");
  const live = f.products.filter((p) => p.availability === "in_stock" && p.stock > 0 && /^https:\/\/www\.fetchtcg\.com\//.test(p.url));
  const game = pickGame(live, sets);
  if (!game) throw new Error(`no game in the feed matches our Magic sets (games: ${[...new Set(live.map((p) => p.gameId))].join(", ")})`);
  const cards: FetchLiveCard[] = [];
  for (const p of live) {
    if (p.gameId !== game) continue;
    const c = pickCondition(p.conditions ?? []);
    if (!c) continue;
    cards.push({ s: p.set, no: p.number, n: p.name, f: p.finish, c: c.condition, p: cents(c.price), u: p.url });
  }
  if (!cards.length) throw new Error("no Magic cards");
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT_DIR}/${market}.json`, JSON.stringify({ fetchedAt: new Date().toISOString(), currency, cards }));
  console.log(`Fetch TCG ${market.toUpperCase()}: ${cards.length} in-stock Magic listings kept (game "${game}", feed of ${f.products.length}).`);
}

async function main() {
  const key = process.env.FETCH_TCG_API_KEY;
  if (!key) {
    console.log("Fetch TCG: no FETCH_TCG_API_KEY; no Fetch row this build.");
    return;
  }
  const sets = ourSets();
  for (const m of ["au", "nz"] as const) {
    await one(m, key, sets).catch((e) => console.warn(`Fetch TCG ${m.toUpperCase()} feed not read (${(e as Error).message}); no Fetch row there this build.`));
  }
}

main();
