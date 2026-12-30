// Server side of the launch gallery: reads data/launch/<slug>.json (scripts/launch-cards.ts) and links each card to its price page here.
import fs from "node:fs";
import path from "node:path";
import { cardPath, readSet, readSets } from "./cards";
import { toGallery, type LaunchRow } from "./launch-cards";

export interface LaunchFile {
  readAt: string;
  cards: LaunchRow[];
}

export function readLaunch(slug: string): LaunchFile | null {
  const f = path.join(process.cwd(), "data", "launch", `${slug}.json`);
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as LaunchFile) : null;
}

/** The gallery of one launch, and how many different cards and pictures it holds. */
export function launchGallery(slug: string, cardSets: readonly string[]) {
  const file = readLaunch(slug);
  if (!file?.cards.length) return null;
  const have = new Set(readSets().sets.map((s) => s.slug));
  const paths = new Map<number, string>();
  for (const s of cardSets) if (have.has(s)) for (const c of readSet(s)) paths.set(c.id, cardPath(s, c.s));
  return {
    readAt: file.readAt,
    rows: file.cards,
    cards: toGallery(file.cards, (id) => paths.get(id) ?? null),
    names: new Set(file.cards.map((c) => c.name)).size,
    latest: file.cards[0].since,
  };
}
