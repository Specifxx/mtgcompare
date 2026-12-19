// Singles in the ads (owner, 2026-12-19: "a 1:2 split between singles:sealed on the ads"; lib/ad-singles.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { baseName, isSingle, mixSingles, ownSetFirst, pickSingles, remix, SINGLE_MAX_CENTS, SINGLE_MIN_CENTS, type SingleCard } from "../src/lib/ad-singles";
import { tilePlacement } from "../src/lib/affiliate";
import { orderTcgTiles, type TcgPoolTile } from "../src/lib/ebay-takeover";

const S = (n: number): { slug: string; kind?: "single" } => ({ slug: `s${n}` });
const C = (n: number) => ({ slug: `c${n}`, kind: "single" as const });

test("one tile in three is a single, from the second: any run of three holds two sealed and one card", () => {
  const out = mixSingles([1, 2, 3, 4, 5, 6, 7, 8].map(S), [1, 2, 3, 4, 5].map(C));
  assert.deepEqual(out.map((t) => t.slug), ["s1", "c1", "s2", "s3", "c2", "s4", "s5", "c3", "s6", "s7", "c4", "s8"]);
  for (let i = 0; i + 3 <= out.length; i += 3) assert.equal(out.slice(i, i + 3).filter(isSingle).length, 1);
});

test("short of singles it stays sealed; short of sealed it stops, so cards never outnumber the split", () => {
  assert.deepEqual(mixSingles([1, 2, 3, 4, 5].map(S), [C(1)]).map((t) => t.slug), ["s1", "c1", "s2", "s3", "s4", "s5"]);
  // A five-tile rail gets two cards, an eight-tile strip three.
  assert.equal(mixSingles([1, 2, 3, 4, 5, 6].map(S), [1, 2, 3].map(C), 5).filter(isSingle).length, 2);
  assert.equal(mixSingles([1, 2, 3, 4, 5, 6].map(S), [1, 2, 3].map(C), 8).filter(isSingle).length, 3);
  assert.deepEqual(mixSingles([S(1)], [1, 2, 3].map(C)).map((t) => t.slug), ["s1", "c1"]);
  assert.deepEqual(mixSingles([], [C(1)]), []);
  assert.equal(mixSingles([1, 2, 3, 4, 5, 6].map(S), [1, 2, 3].map(C), 4).length, 4);
});

test("remix reorders only the sealed tiles, then deals the split again", () => {
  const mixed = mixSingles([1, 2, 3, 4].map(S), [1, 2].map(C));
  const out = remix(mixed, (s) => [...s].reverse());
  assert.deepEqual(out.map((t) => t.slug), ["s4", "c1", "s3", "s2", "c2", "s1"]);
});

test("a set page's own cards come first", () => {
  const cards = [{ set: "a", id: 1 }, { set: "b", id: 2 }, { set: "b", id: 3 }];
  assert.deepEqual(ownSetFirst(cards, "b").map((c) => c.id), [2, 3, 1]);
  assert.deepEqual(ownSetFirst(cards, null).map((c) => c.id), [1, 2, 3]);
});

test("the hottest singles: round-robin over the popular sets, inside the price band, one printing per name", () => {
  const cards: Record<string, SingleCard[]> = {
    hot: [
      { id: 1, name: "Traveling Chocobo (Borderless) (Neon Ink Pink)", cents: 200000, set: "hot" }, // over the ceiling
      { id: 2, name: "Traveling Chocobo (Borderless) (Neon Ink Blue)", cents: 20000, set: "hot" },
      { id: 3, name: "Traveling Chocobo (Borderless) (Neon Ink Green)", cents: 19000, set: "hot" }, // same card, another ink
      { id: 4, name: "Sephiroth, Fabled SOLDIER (Borderless)", cents: 7000, set: "hot" },
      { id: 5, name: "Cheap Common", cents: 500, set: "hot" }, // under the floor
    ],
    next: [
      { id: 6, name: "The Soul Stone (Borderless)", cents: 18000, set: "next" },
      { id: 7, name: "Spectacular Spider-Man (0235)", cents: 5000, set: "next" },
    ],
  };
  const out = pickSingles(["hot", "next", "hot"], (s) => cards[s] ?? []);
  assert.deepEqual(out.map((c) => c.id), [2, 6, 4, 7]);
  assert.ok(out.every((c) => c.cents >= SINGLE_MIN_CENTS && c.cents <= SINGLE_MAX_CENTS));
  assert.equal(baseName("Avatar Aang (Raised Foil)"), "avatar aang");
  assert.equal(pickSingles(["hot", "next"], (s) => cards[s] ?? [], 1).length, 1);
});

test("a single card's tile reads under its own placement; a sealed tile keeps the surface's", () => {
  assert.equal(tilePlacement("gutter-tcg", { kind: "single" }), "gutter-tcg-single");
  assert.equal(tilePlacement("gutter-tcg", {}), "gutter-tcg");
  assert.equal(tilePlacement("phone-tcg-top", { kind: "single" }), "phone-tcg-top-single");
  assert.equal(tilePlacement("tcgplayer-takeover", { kind: "single" }), "tcgplayer-takeover-single");
  assert.equal(tilePlacement("tcgplayer-bubble", { kind: "single" }), "tcgplayer-bubble-single");
  assert.equal(tilePlacement("tile-tcg", { kind: "single" }), "tile-tcg"); // no twin: the surface's own
});

test("the takeover keeps the page's product and viewed ones first among the sealed, and still deals one card in three", () => {
  const t = (slug: string, kind?: "single"): TcgPoolTile => ({ slug, name: slug, imageUrl: "x", priceCents: 100, url: "https://www.tcgplayer.com/product/1", ...(kind ? { kind } : {}) });
  const pool = [t("a"), t("b"), t("k1", "single"), t("c"), t("d"), t("k2", "single"), t("e")];
  const out = orderTcgTiles(pool, "/us/p/d", ["c"], 8);
  assert.deepEqual(out.map((o) => o.tile.slug), ["d", "k1", "c", "a", "k2", "b", "e"]);
  assert.equal(out[0].source, "page");
  assert.equal(out[2].source, "viewed");
});
