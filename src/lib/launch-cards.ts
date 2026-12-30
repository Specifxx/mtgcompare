// The launch card gallery's data (2026-12-30, owner: "the best quality card gallery ... and same with the other card games"): every
// card shown so far of a set about to come out, from Scryfall's public card API (one request a set a day, in card-prices.yml), kept in
// data/launch/<slug>.json. Scryfall holds only cards Wizards has shown, with their pictures cropped square to the card and no watermark;
// it asks that pictures are linked from its own server uncut, with the artist and copyright lines left on, which is how they are used.
// Nothing is typed by hand, so a card shown today is in the gallery after the next read.
import type { LaunchCard } from "@/components/launch-gallery/LaunchGallery";

export interface Launch {
  slug: string;
  /** Scryfall set codes: the main set, then its Commander decks. */
  sets: readonly string[];
  /** The last day it is read: a month after release every card is known. */
  until: string;
}

export const LAUNCHES: readonly Launch[] = [{ slug: "nauctis", sets: ["nau", "nac"], until: "2027-03-05" }];

/** The parts of a Scryfall card this uses. */
export interface ScryfallCard {
  id: string;
  name: string;
  set: string;
  collector_number: string;
  rarity: string;
  tcgplayer_id?: number;
  type_line?: string;
  mana_cost?: string;
  oracle_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  colors?: string[];
  reprint?: boolean;
  lang?: string;
  image_status?: string;
  image_updated_at?: string;
  image_uris?: Record<string, string>;
  card_faces?: { name: string; type_line?: string; mana_cost?: string; oracle_text?: string; power?: string; toughness?: string; colors?: string[]; image_uris?: Record<string, string> }[];
}

export interface LaunchRow {
  id: string;
  tcg: number | null;
  name: string;
  set: string;
  no: string;
  rarity: string;
  type: string;
  cost: string;
  stats: string;
  text: string;
  colours: string[];
  /** A second (or later) printing of a card that is in the set at a lower number: the special frames and promos. */
  alt: boolean;
  img: string;
  full: string;
  /** The day it was first seen here. */
  since: string;
}

const COLOUR: Record<string, string> = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green" };
const num = (no: string) => Number(/\d+/.exec(no)?.[0] ?? 1e9);

/** Pure: Scryfall's cards as gallery rows. A card with no real picture yet is left out; `before` keeps each card's first day. */
export function launchRows(cards: readonly ScryfallCard[], before: readonly LaunchRow[], today: string): LaunchRow[] {
  const since = new Map(before.map((r) => [r.id, r.since]));
  const low = new Map<string, ScryfallCard>();
  const good = cards.filter((c) => (c.lang ?? "en") === "en" && c.image_status !== "missing" && c.image_status !== "placeholder" && (c.image_uris ?? c.card_faces?.[0]?.image_uris)?.large);
  for (const c of good) {
    const k = c.name;
    const had = low.get(k);
    if (!had || (had.set === c.set && num(c.collector_number) < num(had.collector_number))) low.set(k, c);
  }
  return good
    .map((c): LaunchRow => {
      const f = c.card_faces?.[0];
      const pics = (c.image_uris ?? f?.image_uris)!;
      const pt = c.power ?? f?.power;
      const colours = c.colors ?? f?.colors ?? [];
      return {
        id: `${c.set}-${c.collector_number.toLowerCase()}`,
        tcg: c.tcgplayer_id ?? null,
        name: c.name,
        set: c.set,
        no: c.collector_number,
        rarity: c.rarity,
        type: c.type_line ?? f?.type_line ?? "",
        cost: c.mana_cost || f?.mana_cost || "",
        stats: pt != null ? `${pt}/${c.toughness ?? f?.toughness}` : c.loyalty ? `Loyalty ${c.loyalty}` : "",
        text: c.oracle_text ?? (c.card_faces ?? []).map((x) => `${x.name}: ${x.oracle_text ?? ""}`).join("\n\n"),
        colours: colours.length ? colours.map((x) => COLOUR[x] ?? x) : ["Colorless"],
        alt: low.get(c.name) !== c,
        img: pics.large,
        full: pics.png ?? pics.large,
        since: since.get(`${c.set}-${c.collector_number.toLowerCase()}`) ?? (before.length ? today : (c.image_updated_at ?? today).slice(0, 10)),
      };
    })
    .sort((a, b) => b.since.localeCompare(a.since) || Number(a.alt) - Number(b.alt) || a.set.localeCompare(b.set) * -1 || num(a.no) - num(b.no));
}

/** "Legendary Creature — Shark" → "Creature": the gallery's type filter. */
export function kindOf(type: string): string {
  for (const k of ["Creature", "Planeswalker", "Battle", "Land", "Artifact", "Enchantment", "Instant", "Sorcery"]) if (type.includes(k)) return k;
  return "Other";
}

/** Mana symbols as text: "{2}{W}{W}" → "2WW", "{T}" → "Tap". */
export const plainMana = (t: string) => t.replace(/\{T\}/g, "Tap").replace(/\{([^}]+)\}/g, "$1");

/** Special printings are drawn until the main list is long enough to stand alone, so the page never grows past a few hundred pictures. */
export const ALTS_UNTIL = 160;

export function toGallery(rows: readonly LaunchRow[], hrefOf: (tcg: number) => string | null): LaunchCard[] {
  const base = rows.filter((r) => !r.alt).length;
  return rows
    .filter((r) => !r.alt || base < ALTS_UNTIL)
    .map((r) => {
      const href = r.tcg ? hrefOf(r.tcg) : null;
      return {
        id: r.id,
        name: r.name,
        number: `${r.set.toUpperCase()} ${r.no}`,
        line: [r.rarity[0].toUpperCase() + r.rarity.slice(1), r.type, plainMana(r.cost), r.stats].filter(Boolean).join(" · "),
        text: plainMana(r.text),
        colours: r.colours,
        kind: r.alt ? "Special printing" : kindOf(r.type),
        img: r.img,
        full: r.full,
        ...(href ? { href, hrefLabel: "Today’s price of this card" } : {}),
        credit: "Card image via Scryfall. © Wizards of the Coast",
        date: r.since,
      };
    });
}
