// What the collection's own search can add (VaultBoard.tsx AddBox): sealed product from the region's browse index, single cards from the
// card search, each at the price this page values it by. Loaded only when someone types.
import { cardImage } from "@/lib/cards-client";
import { loadIndex } from "@/lib/index-client";
import { REGIONS, type Region } from "@/lib/regions";
import { CARD_FINISHES, cardItemId, type PriceFile } from "@/lib/vault";
import type { AddHit } from "./VaultBoard";

type Found = { hits?: { id: number; n: string; no: string; set: string; setName: string; s: string }[] };

async function sealed(q: string, region: Region, file: PriceFile | null): Promise<AddHit[]> {
  const { market, currency } = REGIONS[region];
  const [index, { rankSearch }] = await Promise.all([loadIndex(region), import("@/lib/search-index")]);
  const by = new Map((file?.products ?? []).map((p) => [p.u, p]));
  return rankSearch(index.cards, q, 8).products.flatMap((c) => {
    const p = by.get(c.slug);
    return p ? [{ id: p.id, name: c.name, href: `/${region}/p/${c.slug}`, image: c.imageUrl, market, currency, addedCents: p.prices?.[market]?.cents ?? 0, sub: `Sealed · ${market} stores` }] : [];
  });
}

const get = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url, { credentials: "omit" });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

async function cards(q: string): Promise<AddHit[]> {
  const hits = (await get<Found>(`/api/cards/search?q=${encodeURIComponent(q)}`)).hits ?? [];
  // Each finish has its own price, kept by set.
  const sets = [...new Set(hits.map((h) => h.set))];
  const prices = Object.fromEntries(await Promise.all(sets.map(async (s) => [s, (await get<{ p?: Record<string, (number | null)[]> }>(`/api/cards/prices/${s}`).catch(() => null))?.p ?? {}] as const)));
  return hits.flatMap((h) =>
    (prices[h.set]?.[h.id] ?? []).flatMap((cents, f) =>
      cents && cents > 0
        ? [{
            id: cardItemId(h.id, f),
            name: `${h.n}${f ? ` (${CARD_FINISHES[f].toLowerCase()})` : ""} · ${h.setName}`,
            href: `/card-prices/${h.set}/${h.s}`,
            image: cardImage(h.id),
            market: "US",
            currency: "USD",
            addedCents: cents,
            set: h.set,
            sub: `${[h.no && `#${h.no.replace(/^#/, "")}`, CARD_FINISHES[f]].filter(Boolean).join(" · ")} · TCGplayer market price`,
          }]
        : [],
    ),
  );
}

/** Both at once; one failing still shows the other. */
export async function searchToAdd(q: string, region: Region, file: PriceFile | null): Promise<AddHit[]> {
  const got = await Promise.allSettled([sealed(q, region, file), cards(q)]);
  if (got.every((g) => g.status === "rejected")) throw new Error("search");
  return got.flatMap((g) => (g.status === "fulfilled" ? g.value : [])).slice(0, 20);
}
