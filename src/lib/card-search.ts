// The card search over data/cards/search.json (lib/cards.ts searchCards), for the /api/cards/search route and the search page.
// SERVER ONLY. The index is read once per server instance (~100,000 rows) and kept.
import { findSets, fixQuery, nameWords, type SetHit } from "./card-find";
import { normalise, readSearch, readSet, readSets, searchCards, cardValue, type SearchHit } from "./cards";

let sets: Map<string, { name: string; abbr: string | null }> | null = null;
let words: Map<string, number> | null = null;

export interface CardAnswer {
  hits: (SearchHit & { setName: string })[];
  total: number;
  /** The sets the query names, best first. */
  sets: SetHit[];
  /** What the query was read as, when nothing matched it as typed ("sheolred" is "sheoldred"). */
  fixed: string | null;
}

export function cardSearch(q: string, limit = 12): CardAnswer {
  sets ??= new Map(readSets().sets.map((s) => [s.slug, { name: s.name, abbr: s.abbr }]));
  const rows = readSearch();
  let { hits, total } = searchCards(rows, sets, q, limit);
  // "conflux" is the card as well as the set; a set that only has the word somewhere in its name steps aside for the card.
  const called = hits.some((h) => normalise(h.n) === normalise(q));
  const named = findSets(readSets().sets, q).filter((s) => s.exact || !called);
  // The query is a set's whole name: its dearest cards, not the few cards with that word in their name, unless one is called exactly that.
  if (named[0]?.exact && !called) {
    const slug = named[0].slug;
    const all = readSet(slug).map((c): SearchHit => ({ set: slug, s: c.s, n: c.n, no: c.no, v: cardValue(c.p) ?? 0, id: c.id }));
    hits = all.sort((a, b) => b.v - a.v).slice(0, limit);
    total = all.length;
  } else if (!total && !named.length) {
    words ??= nameWords(rows.map((r) => r[2]));
    const fixed = fixQuery(words, q);
    const again = fixed ? cardSearch(fixed, limit) : null;
    if (again?.total) return { ...again, fixed };
  }
  return { hits: hits.map((h) => ({ ...h, setName: sets!.get(h.set)?.name ?? "" })), total, sets: named, fixed: null };
}
