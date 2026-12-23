import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { admitUnderFloor, believableFloor, boxesTitledAsPacks, demotePlaceholderPrices, offerRowsForRead, productStat, demoteSuspectStores, distrustRead, dormantStores, dropHighOutliers, dropLowOutliers, floorReport, isBorrowedPhoto, marketByProduct, nextPhoto, offerRef, photoOwner, pickName, planMoves, priceOf, rankImages, refuseOtherCurrency, rowsFromReads, sourcesFor, tcgPhotoKeys, type ImportRow, type StoreRead, type UnderFloor } from "../src/lib/importer";
import { readShopifyCollection } from "../src/lib/feeds";
import { headlineOffer, offerStock, openStoreCount, rankOffers, OFFER_STALE_MS } from "../src/lib/sealed-offers";
import type { FeedProduct } from "../src/lib/feeds";
import { regionFromCountry } from "../src/lib/regions";
import { feedCountry, STORES, STORE_BY_KEY, TCGPLAYER, type StoreConfig } from "../src/lib/stores";
import { identify, isIdentity, type SealedIdentity } from "../src/lib/sealed-title";

const store: StoreConfig = { key: "s1", name: "Store One", base: "https://s1.example", market: "AU", platform: "shopify", country: "AU", collections: ["pokemon"] };

function prod(id: string, title: string, variants: [number, boolean][]): FeedProduct {
  return { id, title, url: `https://s1.example/products/${id}`, imageUrl: null, currency: null, variants: variants.map(([priceCents, available]) => ({ priceCents, available })) };
}

/** What identify() reads a title as, for the option rule inside priceOf. */
function read(title: string) {
  const id = identify(title, { strict: false });
  assert.ok(isIdentity(id), title);
  return id;
}

test("price: cheapest AVAILABLE variant, never a sub-floor deposit variant", () => {
  const box = read("Magic: The Gathering - Bloomburrow Play Booster Box");
  const p = prod("a", "Bloomburrow Play Booster Box", [[100, true], [26995, true], [24995, false]]);
  assert.deepEqual(priceOf(p, 10500, box), { priceCents: 26995, inStock: true });
  const sold = prod("b", "Bloomburrow Play Booster Box", [[26995, false], [25995, false]]);
  assert.deepEqual(priceOf(sold, 10500, box), { priceCents: 25995, inStock: false });
  assert.equal(priceOf(prod("c", "x", [[500, true]]), 10500, box), null);
});

test("price: an option that is not the product its title names is never its price, and is counted by reason", () => {
  const box = read("Magic: The Gathering - The Hobbit Play Booster Box");
  const hobbit = prod("h", "Magic: The Gathering - The Hobbit Play Booster Box", []);
  hobbit.variants = [
    { id: 1, priceCents: 600, available: true, title: "Hobbit Booster" },
    { id: 2, priceCents: 18000, available: true, title: "Hobbit Display" },
  ];
  const leftOut = {};
  assert.deepEqual(priceOf(hobbit, 0, box, leftOut), { priceCents: 18000, inStock: true, variantId: 2 });
  assert.deepEqual(leftOut, { other: 1 });
  // the product itself sold out: sold out, not the price of six of them
  hobbit.variants = [{ priceCents: 15000, available: false, title: "Play Booster Box" }, { priceCents: 87000, available: true, title: "Sealed Case (6 Play Booster Boxes)" }];
  assert.deepEqual(priceOf(hobbit, 0, box), { priceCents: 15000, inStock: false });
  hobbit.variants = [{ priceCents: 26995, available: true, title: "Default Title" }];
  assert.deepEqual(priceOf(hobbit, 10500, box), { priceCents: 26995, inStock: true });
});

test("price: a damaged box is never the product's price, even when the shop sells no other", () => {
  const bundle = read("Magic: The Gathering - Bloomburrow Bundle");
  const p = prod("d", "Magic: The Gathering - Bloomburrow Bundle", []);
  p.variants = [
    { priceCents: 3995, available: true, title: "Damaged Box" },
    { priceCents: 4995, available: true, title: "Standard" },
  ];
  assert.deepEqual(priceOf(p, 0, bundle), { priceCents: 4995, inStock: true });
  p.variants = [{ priceCents: 3995, available: true, title: "Minor box damage" }, { priceCents: 4295, available: true, title: "Dented" }];
  assert.equal(priceOf(p, 0, bundle), null);
});

test("the run's log says which prices the type floors kept off the pages, product by product", () => {
  // The cheapest Marvel scene boxes sold for US$19.85 on 23 December 2026, under the US$25 floor of a scene box.
  const scene = "Magic: The Gathering - Marvel Super Heroes Scene Box - Villains Unleashed";
  const shop = (key: string, products: FeedProduct[]): StoreRead => {
    const us = { ...store, key, market: "US" as const };
    const underFloor: UnderFloor[] = [];
    return { store: us, ok: true, error: null, rows: rowsFromReads(us, [{ handle: "magic-the-gathering", ok: true, products }], {}, [], underFloor), underFloor, products: products.length, rediscovered: false, ms: 0 };
  };
  const box = prod("blb", "Magic: The Gathering - Bloomburrow Play Booster Box", [[16999, true]]);
  const reads = [
    shop("a", [prod("v", scene, [[1999, true]])]),
    shop("b", [prod("v", scene, [[2199, true]])]),
    // Two prices: the page keeps the one over the floor, and the log still says the cheaper one.
    shop("c", [prod("v", scene, [[2099, true], [2799, true]])]),
    shop("d", [prod("v", scene, [[1899, false]]), box]),
  ];
  assert.deepEqual(reads.map((r) => r.rows.map((x) => x.priceCents)), [[], [], [2799], [16999]]);
  assert.deepEqual(floorReport(reads), [
    "priced under their type's floor, so not shown at that price: 4 listings of 1 products, 3 of them in stock",
    "  scene-box|msh|unleashed-villains: 4 listings, 3 in stock",
    "::group::every listing under its floor",
    `  scene-box|msh|unleashed-villains | US a | 1999 | ${scene}`,
    `  scene-box|msh|unleashed-villains | US b | 2199 | ${scene}`,
    `  scene-box|msh|unleashed-villains | US c | 2099 | ${scene}`,
    `  scene-box|msh|unleashed-villains | US d | 1899 sold out | ${scene}`,
    "::endgroup::",
  ]);
  assert.deepEqual(floorReport([shop("e", [box])]), [], "nothing under a floor: nothing to say");
});

test("a product that TCGplayer sells near its type's floor or under it has a floor of its own; no product's floor ever rises", () => {
  assert.equal(believableFloor("scene-box", "US", 1934), 1160, "Villains Unleashed sold for US$19.34 lately, and every scene box had to ask US$25.00");
  assert.equal(believableFloor("scene-box", "AU", 1934), 1741, "in the market's own currency, as roughly as the floors themselves");
  assert.equal(believableFloor("commander-deck-set", "US", 7843), 6274, "a pair of decks keeps four fifths: one of the two alone costs up to three quarters of it");
  assert.equal(believableFloor("commander-deck-set", "US", 26000), 10000, "a dear product keeps its type's floor");
  assert.equal(believableFloor("scene-box", "US", undefined), 2500, "nothing known of its price: the type's floor");
  assert.equal(believableFloor("secret-lair", "US", 623), 2000, "single promo cards are titled as drops: that floor stays for all of them");
});

test("a market price speaks for a product only when one catalogue product alone is read as it", () => {
  const market = marketByProduct([
    { title: "Magic: The Gathering Marvel Super Heroes Scene Box - Villains Unleashed", marketCents: 1934 },
    { title: "Magic: The Gathering Lorwyn Eclipsed Commander Decks [Set of 2]", marketCents: 7843 },
    { title: "Magic: The Gathering Star Trek Scene Box - Divergent Timelines", marketCents: null },
    { title: "Magic: The Gathering Foundations Commander Deck - Keen Engineering", marketCents: 2224 },
    { title: "Magic: The Gathering Foundations Commander Deck: Keen Engineering", marketCents: 9999 },
    { title: "Magic: The Gathering Card Sleeves", marketCents: 500 },
  ]);
  assert.deepEqual([...market], [["scene-box|msh|unleashed-villains", 1934], ["ecl|commander-deck-set", 7843]]);
});

test("a product that sells under its type's floor is shown at its own price, and a part of it still is not", () => {
  const read = (key: string, products: FeedProduct[]): StoreRead => {
    const underFloor: UnderFloor[] = [];
    const s: StoreConfig = { ...store, key, market: "US" };
    return { store: s, ok: true, error: null, rows: rowsFromReads(s, [{ handle: "magic", ok: true, products }], {}, [], underFloor), underFloor, products: products.length, rediscovered: false, ms: 0 };
  };
  const scene = "Magic: The Gathering Marvel Super Heroes Scene Box - Villains Unleashed";
  const pair = "Magic: The Gathering Lorwyn Eclipsed Commander Decks [Set of 2]";
  const market = new Map([["scene-box|msh|unleashed-villains", 1934], ["ecl|commander-deck-set", 7843]]);
  const reads = [
    read("a", [prod("a1", scene, [[1999, true]]), prod("a2", pair, [[7946, true]])]),
    // Its only price is one deck's.
    read("b", [prod("b1", pair, [[4495, true]]), prod("b2", scene, [[200, true]])]),
    // It showed the dearer option while the box's own price was thrown away.
    read("c", [prod("c1", scene, [[2099, true], [2799, true]])]),
    // In stock at a price that was always shown, sold out at a lower one: the one people can buy stays.
    read("d", [prod("d1", scene, [[2699, true]]), prod("d2", scene, [[1899, false]])]),
    { ...read("e", [prod("e1", scene, [[1999, true]])]), ok: false },
  ];
  const seen = () => reads.map((r) => r.rows.map((x) => [x.identity.groupKey, x.priceCents, x.inStock]));
  assert.deepEqual(seen(), [[], [], [["scene-box|msh|unleashed-villains", 2799, true]], [["scene-box|msh|unleashed-villains", 2699, true]], []]);
  const shown = admitUnderFloor(reads, market);
  assert.deepEqual(shown.map((x) => [x.store.key, x.row.priceCents]), [["a", 1999], ["a", 7946], ["c", 2099], ["d", 1899]]);
  assert.deepEqual(seen(), [
    [["scene-box|msh|unleashed-villains", 1999, true], ["ecl|commander-deck-set", 7946, true]],
    [],
    [["scene-box|msh|unleashed-villains", 2099, true]],
    [["scene-box|msh|unleashed-villains", 2699, true]],
    [],
  ]);
  assert.deepEqual(reads.map((r) => r.underFloor!.map((u) => u.priceCents)), [[], [4495, 200], [], [], [1999]], "what stays out is still reported");
  assert.deepEqual(admitUnderFloor([read("f", [prod("f1", scene, [[1999, true]])])], new Map()), [], "no market price known: the type's floor holds");
});

test("a listing that sells the box and the pack is a row on both pages, each opening its own option", () => {
  // mysterymtg.com, 2026-12-22.
  const listing = prod("reality-fracture-fra-collector-display", "Reality Fracture (FRA) Collector Display", []);
  listing.imageUrl = "https://cdn.shopify.com/fra-collector-display.jpg";
  listing.variants = [
    { id: 40000000011, priceCents: 37000, available: true, title: "Box" },
    { id: 40000000012, priceCents: 3100, available: true, title: "Pack" },
  ];
  const tally = {};
  const read = (products: FeedProduct[]) => rowsFromReads({ ...store, market: "US" }, [{ handle: "magic-the-gathering", ok: true, products }], tally);
  const seen = (products: FeedProduct[]) => read(products).map((r) => [r.identity.groupKey, r.title, r.priceCents, r.inStock, r.url.split("/products/")[1], r.imageUrl && "photo"]);
  assert.deepEqual(seen([listing]), [
    ["fra|collector-booster-box", "Reality Fracture (FRA) Collector Display", 37000, true, "reality-fracture-fra-collector-display?variant=40000000011", "photo"],
    // A display's photo is no pack's.
    ["fra|collector-booster", "Reality Fracture Collector Booster Pack", 3100, true, "reality-fracture-fra-collector-display?variant=40000000012", null],
  ]);
  assert.deepEqual(tally, { other: 1, placed: 1 });
  // The pack alone sold out: that is the pack's row, and no price for the box.
  listing.variants[1].available = false;
  assert.deepEqual(seen([listing]).map((r) => [r[0], r[2], r[3]]), [["fra|collector-booster-box", 37000, true], ["fra|collector-booster", 3100, false]]);
  // The shop's own listing of the pack is cheaper: one row a product.
  listing.variants[1].available = true;
  assert.deepEqual(seen([listing, prod("fra-pack", "Magic: The Gathering - Reality Fracture Collector Booster Pack", [[2999, true]])]).map((r) => [r[0], r[2]]), [["fra|collector-booster-box", 37000], ["fra|collector-booster", 2999]]);
  // Nobody can order from it: neither page.
  assert.deepEqual(read([{ ...listing, pickupOnly: true }]), []);
});

test("a drop sold only in foil under a title that does not say so is the foil's row, with its photo", () => {
  // cardmonstergames.com, 2026-12-22.
  const listing = prod("kexp", "Magic the Gathering, Secret Lair: KEXP: Where the Music Matters", []);
  listing.imageUrl = "https://cdn.shopify.com/kexp.jpg";
  listing.variants = [{ id: 40000000021, priceCents: 4999, available: true, title: "Rainbow Foil" }];
  const rows = rowsFromReads({ ...store, market: "US" }, [{ handle: "magic-the-gathering", ok: true, products: [listing] }]);
  assert.deepEqual(rows.map((r) => [r.identity.groupKey, r.identity.name, r.priceCents, r.imageUrl]), [
    ["secret-lair|-|foil-kexp-matters-music-where", "Secret Lair: KEXP: Where the Music Matters - Rainbow Foil Edition", 4999, "https://cdn.shopify.com/kexp.jpg"],
  ]);
});

test("a store keeps its best listing per product: in stock beats cheaper-but-sold-out", () => {
  const rows = rowsFromReads(store, [
    {
      handle: "magic-the-gathering",
      ok: true,
      products: [
        prod("bundle-1", "Magic: The Gathering - Bloomburrow Bundle", [[7995, false]]),
        prod("bundle-2", "Magic Bloomburrow - Bundle", [[8995, true]]),
        prod("single", "Maha, Its Feathers Night (Borderless) 278/281 Bloomburrow", [[5000, true]]),
      ],
    },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].identity.groupKey, "blb|bundle");
  assert.equal(rows[0].priceCents, 8995);
  assert.equal(rows[0].inStock, true);
});

test("titles in a non-Magic collection must say Magic, or use a product word only Magic has", () => {
  const rows = rowsFromReads(store, [
    {
      handle: "pre-orders",
      ok: true,
      products: [prod("x", "FINAL FANTASY - Bundle", [[8995, true]]), prod("y", "Magic: The Gathering Final Fantasy Bundle", [[8995, true]]), prod("z", "FINAL FANTASY - Play Booster Box", [[29995, true]])],
    },
  ]);
  assert.deepEqual(rows.map((r) => r.title).sort(), ["FINAL FANTASY - Play Booster Box", "Magic: The Gathering Final Fantasy Bundle"]);
});

test("in-stock listings far below the market median are dropped", () => {
  const mk = (key: string, price: number): StoreRead => ({
    store: { ...store, key },
    ok: true,
    error: null,
    products: 1,
    rediscovered: false,
    ms: 0,
    rows: rowsFromReads({ ...store, key }, [{ handle: "magic-the-gathering", ok: true, products: [prod("p", "Magic: The Gathering - Bloomburrow Collector Booster Box", [[price, true]])] }]),
  });
  // A$199.95 against A$1,000+ for the same box: a mislisting. A$299.95 is a big
  // discount, but stores do sell old stock at old prices, so it stays. (A$499.95.)
  const reads = [mk("a", 99995), mk("b", 101995), mk("c", 104995), mk("d", 19995), mk("e", 49995)];
  assert.equal(dropLowOutliers(reads), 1);
  assert.equal(reads[3].rows.length, 0);
  assert.equal(reads[4].rows.length, 1);
});

/** A store read of one in-stock listing per title. */
function readOf(key: string, items: { title: string; cents: number; inStock?: boolean; market?: string }[]): StoreRead {
  const s = { ...store, key, market: (items[0]?.market ?? "AU") as StoreConfig["market"] };
  const products = items.map((it, i) => prod(`${key}-${i}`, it.title, [[it.cents, it.inStock ?? true]]));
  const packs: ImportRow[] = [];
  const rows = rowsFromReads(s, [{ handle: "magic-the-gathering", ok: true, products }], {}, packs);
  return { store: s, ok: true, error: null, products: products.length, rediscovered: false, ms: 0, rows, packs };
}

test("in-stock listings far above the market median are dropped: packs and bundles at 4x, boxes of recent sets at 3x", () => {
  const today = new Date("2026-10-21T00:00:00Z");
  const reads = [
    // "Play Booster x 50" is refused by identify(); a plain pack at 50x the median is the same lot in disguise.
    readOf("a", [{ title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 1099 }, { title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 27000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 90000 }]),
    readOf("b", [{ title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 1149 }, { title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 28000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 95000 }]),
    readOf("c", [{ title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 1199 }, { title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 29000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 100000 }]),
    readOf("d", [
      { title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 54999 }, // 48x: dropped
      { title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 99000 }, // 3.5x, set released 2026-10: dropped
      { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 350000 }, // 3.7x, but Kaldheim is from 2021: kept
    ]),
    readOf("e", [{ title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 4000 }]), // 3.5x a pack: under the 4x bar, kept
  ];
  assert.equal(dropHighOutliers(reads, today), 2);
  assert.deepEqual(reads[3].rows.map((r) => r.identity.groupKey), ["khm|collector-booster-box"]);
  assert.equal(reads[4].rows.length, 1);
  // Sold-out asks are not judged (and don't make the median).
  const sold = [readOf("x", [{ title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 54999, inStock: false }]), ...reads.slice(0, 3)];
  assert.equal(dropHighOutliers(sold, today), 0);
});

test("a store with five or more in-stock prices under half the market median is written as sold out", () => {
  const items = ["Bloomburrow", "Duskmourn: House of Horror", "Foundations", "Aetherdrift", "Tarkir: Dragonstorm", "Edge of Eternities"].map((s) => `Magic: The Gathering - ${s} Bundle`);
  const market = (key: string, cents: number) => readOf(key, items.map((title) => ({ title, cents })));
  const reads = [market("a", 12000), market("b", 13000), market("c", 14000), market("depot", 5000), readOf("once", [{ title: items[0], cents: 5000 }])];
  assert.deepEqual(demoteSuspectStores(reads), [{ store: "depot", low: 6 }]);
  assert.ok(reads[3].rows.every((r) => !r.inStock), "its rows stay, as sold out");
  assert.ok(reads[4].rows.every((r) => r.inStock), "one cheap listing is a deal, not a pattern");
  assert.ok(reads[0].rows.every((r) => r.inStock));
});

test("a cheap store is not a suspect store: 5 low prices among many ordinary ones", () => {
  const sets = ["Bloomburrow", "Duskmourn: House of Horror", "Foundations", "Aetherdrift", "Tarkir: Dragonstorm", "Edge of Eternities", "Lorwyn Eclipsed", "Secrets of Strixhaven", "The Hobbit", "Reality Fracture"];
  const items = sets.flatMap((s) => [`Magic: The Gathering - ${s} Bundle`, `Magic: The Gathering - ${s} Play Booster Box`, `Magic: The Gathering - ${s} Collector Booster Box`]);
  const market = (key: string, cents: number) => readOf(key, items.map((title) => ({ title, cents })));
  const cheap = readOf(
    "discounter",
    items.map((title, k) => ({ title, cents: k < 5 ? 19000 : 40000 })),
  );
  const reads = [market("a", 40000), market("b", 41000), market("c", 42000), cheap];
  assert.equal(cheap.rows.length, 30);
  assert.deepEqual(demoteSuspectStores(reads), []);
  assert.ok(cheap.rows.every((r) => r.inStock));
});

test("a store is asked for its prices in a country that pays in its market's currency", () => {
  for (const s of STORES.filter((x) => x.platform === "shopify")) {
    const region = regionFromCountry(feedCountry(s));
    assert.equal(region?.toUpperCase(), s.market, `${s.key} (${s.market}) is asked for ${feedCountry(s)}`);
  }
  // Homes in złoty and Danish crowns: asked for Germany, shown under their own country.
  assert.equal(feedCountry(STORE_BY_KEY.get("cardhorizon")!), "DE");
  assert.equal(STORE_BY_KEY.get("cardhorizon")!.country, "PL");
  assert.equal(feedCountry({ market: "EU", country: "DK" }), "DE");
  assert.equal(feedCountry({ market: "EU", country: "IT" }), "IT");
  assert.equal(feedCountry({ market: "UK", country: "GB" }), "GB");
});

test("a store whose prices are all several times everyone else's was read in another currency: its read is refused", () => {
  // Card Horizon, 2026-12-22: the euro price times 3.8, in złoty.
  const items = [
    { title: "Magic: The Gathering - Bloomburrow Bundle", cents: 6000 },
    { title: "Magic: The Gathering - Foundations Play Booster Box", cents: 14000 },
    { title: "Magic: The Gathering - Aetherdrift Play Booster Box", cents: 12000 },
    { title: "Magic: The Gathering - Tarkir: Dragonstorm Collector Booster Box", cents: 30000 },
    { title: "Magic: The Gathering - Reality Fracture Play Booster", cents: 549 },
    { title: "Magic: The Gathering - Edge of Eternities Bundle", cents: 5500 },
  ];
  const shop = (key: string, times: number) => readOf(key, items.map((i) => ({ title: i.title, cents: Math.round(i.cents * times), market: "EU" })));
  const reads = [shop("a", 1), shop("b", 1.1), shop("zloty", 3.8), shop("dear", 2.1)];
  assert.ok(reads.every((r) => r.rows.length === items.length));
  assert.deepEqual(refuseOtherCurrency(reads).map((r) => r.store), ["zloty"]);
  assert.equal(reads[2].ok, false);
  assert.deepEqual(reads[2].rows, []);
  assert.match(reads[2].error!, /another currency than EUR/);
  assert.ok(reads[3].ok && reads[3].rows.length === items.length, "a dear store is only dear");
  // Five old boxes at a collector's price among a normal stock are not another currency.
  const sets = ["Bloomburrow", "Duskmourn: House of Horror", "Foundations", "Aetherdrift", "Tarkir: Dragonstorm", "Edge of Eternities", "Lorwyn Eclipsed", "Secrets of Strixhaven", "The Hobbit", "Reality Fracture", "Kaldheim"];
  const plain = (key: string, cents: (i: number) => number) => readOf(key, sets.map((s, i) => ({ title: `Magic: The Gathering - ${s} Bundle`, cents: cents(i), market: "EU" })));
  assert.deepEqual(refuseOtherCurrency([plain("a", () => 6000), plain("b", () => 6500), plain("collector", (i) => (i < 5 ? 30000 : 6200))]), []);
  // Two stores alone settle nothing.
  assert.deepEqual(refuseOtherCurrency([shop("a", 1), shop("zloty", 3.8)]), []);
});

test("dormant: 20+ listings and none in stock; small or selling stores and TCGplayer are not", () => {
  const counts = new Map([
    ["gatheringgames", { listed: 285, inStock: 0 }],
    ["cardtribe", { listed: 21, inStock: 0 }],
    ["tiny", { listed: 19, inStock: 0 }],
    ["busy", { listed: 300, inStock: 1 }],
    ["tcgplayer", { listed: 1500, inStock: 0 }],
  ]);
  assert.deepEqual([...dormantStores(counts)].sort(), ["cardtribe", "gatheringgames"].filter((k) => STORES.some((s) => s.key === k)).sort());
});

test("a title in the shop's own language is the English product when its option says so", () => {
  // donmazo.com's page says "Idioma: Inglés"; without that word nothing does, and a Spanish print is not on an English page.
  const sold = (option: string) =>
    rowsFromReads({ ...store, market: "EU" }, [
      {
        handle: "magic-the-gathering",
        ok: true,
        products: [
          {
            ...prod("avatar-la-leyenda-de-aang-black-sun-scene-box", "Avatar La Leyenda de Aang: Black Sun Scene Box", []),
            variants: [{ priceCents: 3000, available: true, title: option }],
          },
        ],
      },
    ]).map((r) => [r.identity.groupKey, r.priceCents]);
  assert.deepEqual(sold("Inglés"), [["scene-box|tla|black-invasion-sun", 3000]]);
  assert.deepEqual(sold("Español"), []);
  assert.deepEqual(sold("Default Title"), []);
});

test("images: TCGplayer's photo first, then a store photo named for the product, then the largest", () => {
  const words = ["surging", "sparks", "pikachu"];
  const generic = { url: "https://cdn.shopify.com/s/files/1/pokemon-banner.jpg", marketplace: false, area: 4_000_000, words };
  const named = { url: "https://cdn.shopify.com/s/files/1/Surging-Sparks-ETB_pikachu.png?v=1", marketplace: false, area: 500_000, words };
  const small = { url: "https://cdn.shopify.com/s/files/1/etb.jpg", marketplace: false, area: 90_000, words };
  const unknown = { url: "https://woo.example/wp-content/uploads/x.jpg", marketplace: false, area: 0, words };
  const tcg = { url: "https://tcgplayer-cdn.tcgplayer.com/product/1_in_1000x1000.jpg", marketplace: true, area: 0, words };
  assert.deepEqual(rankImages([unknown, small, generic, named, tcg]), [tcg.url, named.url, generic.url, small.url, unknown.url]);
  assert.deepEqual(rankImages([small, small, generic]), [generic.url, small.url]);
});

test("images: a page doesn't keep TCGplayer's photo of a product that stands on another page", () => {
  const photo = (id: number) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg`;
  const deck = read("FINAL FANTASY Commander Deck - FINAL FANTASY VII Limit Break");
  const game = read("FINAL FANTASY Commander Deck - FINAL FANTASY VII Limit Break (Game Edition)");
  assert.notEqual(deck.groupKey, game.groupKey);
  const row = (identity: SealedIdentity, imageUrl: string) => ({ identity, title: identity.name, url: "https://x.example/p", priceCents: 8999, inStock: true, imageUrl });
  const of = (s: StoreConfig, rows: StoreRead["rows"]): StoreRead => ({ store: s, ok: true, error: null, rows, products: rows.length, rediscovered: false, ms: 0 });
  const keys = tcgPhotoKeys([
    // A shop that hotlinks TCGplayer's photo doesn't say whose it is.
    of(store, [row(deck, photo(656732)), row(deck, "https://cdn.shopify.com/s/files/1/ff_deck_limit_break.webp")]),
    of(TCGPLAYER, [row(deck, photo(618904)), row(game, photo(656732))]),
  ]);
  assert.deepEqual([...keys], [[photo(618904), deck.groupKey], [photo(656732), game.groupKey]]);

  assert.equal(isBorrowedPhoto({ groupKey: deck.groupKey, imageUrl: photo(656732) }, keys), true); // the Game Edition's, on the deck's page
  assert.equal(isBorrowedPhoto({ groupKey: game.groupKey, imageUrl: photo(656732) }, keys), false);
  // A photo this run knows nothing of (TCGplayer's row was not read), a shop's, or none: the page keeps what it has.
  assert.equal(isBorrowedPhoto({ groupKey: deck.groupKey, imageUrl: photo(1) }, keys), false);
  assert.equal(isBorrowedPhoto({ groupKey: deck.groupKey, imageUrl: "https://cdn.shopify.com/s/files/1/ff_deck_limit_break.webp" }, keys), false);
  assert.equal(isBorrowedPhoto({ groupKey: deck.groupKey, imageUrl: null }, keys), false);
});

// Real addresses of 23 December: a Canadian shop's stand-in for Nauctis' play booster case (a white box with the set's name on it), the
// real picture it put up later, and another shop's.
const CDN = "https://cdn.shopify.com/s/files/1";
const BLANK = `${CDN}/0936/4737/2569/files/31_039bc92c-3545-456e-9261-910b67a525bf.png?v=1786603428`;
const REAL = `${CDN}/0936/4737/2569/files/MTGSealed_3_2_d8637f70-7777-4c3a-9fc2-934e331cb910.png?v=1794599658`;
const OTHER = `${CDN}/0486/6254/4544/files/MTGNauctisTheSunkenRealmBoosterDisplay_30Packs_0831cdfa-bbfb-408e-8b56-320f757f1729.jpg?v=1794608253`;
const shot = (url: string, more: { marketplace?: boolean; area?: number; words?: string[] } = {}) => ({ url, marketplace: false, area: 1500 * 1500, words: ["nauctis", "sunken", "realm"], ...more });

test("images: whose photo it is, by the shop's folder on its CDN", () => {
  assert.equal(photoOwner(BLANK), "1/0936/4737/2569");
  assert.equal(photoOwner(REAL), photoOwner(BLANK));
  assert.notEqual(photoOwner(OTHER), photoOwner(BLANK));
  // BigCommerce's shops share a host and WordPress's image proxy names the shop first; a shop's own host is its own.
  assert.equal(photoOwner("https://cdn11.bigcommerce.com/s-ab12/images/stencil/1280x1280/products/9/17/box.jpg?c=2"), "cdn11.bigcommerce.com/s-ab12");
  assert.notEqual(photoOwner("https://i0.wp.com/one.example/wp-content/uploads/box.jpg"), photoOwner("https://i0.wp.com/two.example/wp-content/uploads/box.jpg"));
  assert.equal(photoOwner("https://www.shop.example/wp-content/uploads/2026/11/box.jpg"), photoOwner("https://shop.example/wp-content/uploads/2026/12/box-2.jpg"));
  assert.doesNotThrow(() => photoOwner("not an address"));
});

test("images: a shop's photo follows its shop, and only a dead one makes way for another shop's", async () => {
  const there = async () => true;
  const gone = async () => false;
  const tcg = "https://tcgplayer-cdn.tcgplayer.com/product/733552_in_1000x1000.jpg";
  // The shop has put the real picture up: its page takes it, though another shop's names the set in its file.
  assert.equal(await nextPhoto(BLANK, [shot(OTHER), shot(REAL)], there), REAL);
  // The same file uploaded again is the same photo; and one the shop still shows (in its other country's list) is not old.
  assert.equal(await nextPhoto(BLANK, [shot(BLANK.replace("1786603428", "1794599658")), shot(OTHER)], there), null);
  assert.equal(await nextPhoto(BLANK, [shot(REAL), shot(BLANK)], there), null);
  // The shop no longer lists the product: the photo stays while it loads, and makes way for the best there is once it is gone.
  assert.equal(await nextPhoto(BLANK, [shot(OTHER)], there), null);
  assert.equal(await nextPhoto(BLANK, [shot(OTHER)], gone), OTHER);
  // TCGplayer's takes a shop's place when its CDN has it (it has none of this case), and stays for good.
  assert.equal(await nextPhoto(BLANK, [shot(REAL), shot(tcg, { marketplace: true, area: 0 })], there), tcg);
  assert.equal(await nextPhoto(BLANK, [shot(REAL), shot(tcg, { marketplace: true, area: 0 })], gone), REAL);
  assert.equal(await nextPhoto(tcg, [shot(REAL), shot(OTHER)], gone), null);
  // A page with no photo takes the best on offer, as before.
  assert.equal(await nextPhoto(null, [shot(REAL), shot(OTHER)], there), OTHER);
  assert.equal(await nextPhoto(null, [], there), null);
});

test("stock states: stale rows are unknown and never the headline", () => {
  const now = Date.parse("2026-09-25T12:00:00Z");
  const fresh = new Date(now - 3600_000).toISOString();
  const stale = new Date(now - OFFER_STALE_MS - 1).toISOString();
  const offers = [
    { store: "a", priceCents: 100, inStock: true, lastSeen: stale },
    { store: "b", priceCents: 300, inStock: true, lastSeen: fresh },
    { store: "c", priceCents: 200, inStock: false, lastSeen: fresh },
  ];
  assert.equal(offerStock(offers[0], now), "unknown");
  assert.equal(headlineOffer(offers, now)?.store, "b");
  assert.equal(openStoreCount(offers, now), 1);
  assert.deepEqual(rankOffers(offers, now).map((o) => o.store), ["b", "a", "c"]);
});

test("a run reads TCGplayer too, first; --only tcgplayer and --only US include it", () => {
  const all = sourcesFor();
  assert.equal(all.length, STORES.length + 1);
  assert.equal(all[0].key, "tcgplayer");
  assert.deepEqual(sourcesFor(["tcgplayer"]).map((s) => s.key), ["tcgplayer"]);
  const us = sourcesFor(["US"]);
  assert.equal(us[0].key, "tcgplayer");
  assert.equal(us.length, STORES.filter((s) => s.market === "US").length + 1);
  assert.ok(!sourcesFor(["AU"]).some((s) => s.key === "tcgplayer"));
});

// ── products follow their listings to a new key (planMoves) ──────────────────

/** Stored offers: product id → its listings' refs ("unread…" refs are from a store not read this run). */
function stored(offers: Record<string, string[]>) {
  return Object.entries(offers).flatMap(([productId, refs]) => refs.map((ref) => ({ productId, ref, store: ref.startsWith("unread") ? "down" : "up" })));
}
const READ = new Set(["up"]);
/** What this run read: a listing's ref, and the key of each product it sells. */
const sells = (listings: [ref: string, ...keys: string[]][]) => new Map(listings.map(([ref, ...keys]) => [ref, keys]));

test("moves: a product follows most of its listings to a key no product holds", () => {
  const existing = [{ id: "P", groupKey: "blister|-|2pack-discovery-neo" }];
  const prev = stored({ P: ["a", "b", "c"] });
  const now = sells([["a", "blister|-|2pack-discovery-neo-unlimited"], ["b", "blister|-|2pack-discovery-neo-unlimited"], ["c", "blister|-|2pack-discovery-neo"]]);
  assert.deepEqual(planMoves(existing, prev, now, READ), [{ id: "P", from: "blister|-|2pack-discovery-neo", to: "blister|-|2pack-discovery-neo-unlimited" }]);
  // Half is not most; nor are listings of stores that weren't read this run.
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "c", "d"] }), now, READ), []);
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "unread1", "unread2", "unread3"] }), now, READ), []);
});

test("moves: a product whose listings all leave, split several ways, follows them instead of dying", () => {
  // The merged "First Partner Illustration Collection" splits into Series 1, 2 and 3.
  const existing = [{ id: "P", groupKey: "fpic", nameKey: "fpic-series3" }];
  const now = sells([["a", "fpic-series1"], ["b", "fpic-series1"], ["c", "fpic-series3"], ["d", "fpic-series2"]]);
  // To the series its own name says, though Series 1 got more of its listings.
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "c", "d"] }), now, READ), [{ id: "P", from: "fpic", to: "fpic-series3" }]);
  // A name that says none of them: where most went.
  assert.deepEqual(planMoves([{ id: "P", groupKey: "fpic", nameKey: "fpic" }], stored({ P: ["a", "b", "c", "d"] }), now, READ), [{ id: "P", from: "fpic", to: "fpic-series1" }]);
  // Most of its listings went to a key another product holds: it keeps the rest, as its name says.
  assert.deepEqual(
    planMoves(
      [
        { id: "P", groupKey: "blister|-|espathra", nameKey: "blister|-|2pack-espathra" },
        { id: "T", groupKey: "blister|-|1pack-espathra" },
      ],
      stored({ P: ["s1", "s2", "s3", "d1", "d2"], T: ["t"] }),
      sells([["s1", "blister|-|1pack-espathra"], ["s2", "blister|-|1pack-espathra"], ["s3", "blister|-|1pack-espathra"], ["d1", "blister|-|2pack-espathra"], ["d2", "blister|-|2pack-espathra"], ["t", "blister|-|1pack-espathra"]]),
      READ,
    ),
    [{ id: "P", from: "blister|-|espathra", to: "blister|-|2pack-espathra" }],
  );
  // Also when a listing vanished from a store that was read: it goes with the rest.
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "c", "d", "gone"] }), now, READ), [{ id: "P", from: "fpic", to: "fpic-series3" }]);
  // Not when a listing stays, or when a store that lists it wasn't read this run (it isn't dying).
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "c", "d", "e"] }), new Map([...now, ...sells([["e", "fpic"]])]), READ), []);
  assert.deepEqual(planMoves(existing, stored({ P: ["a", "b", "c", "d", "unread"] }), now, READ), []);
});

test("moves: two products after the same free key — exactly one moves", () => {
  const existing = [
    { id: "A", groupKey: "k-a" },
    { id: "B", groupKey: "k-b" },
  ];
  const now = sells([["a1", "K"], ["a2", "K"], ["b1", "K"]]);
  const moves = planMoves(existing, stored({ A: ["a1", "a2"], B: ["b1"] }), now, READ);
  assert.deepEqual(moves, [{ id: "A", from: "k-a", to: "K" }]);
});

test("moves: a swap blocks itself; a chain resolves whatever the order", () => {
  const swap = planMoves(
    [
      { id: "A", groupKey: "k1" },
      { id: "B", groupKey: "k2" },
    ],
    stored({ A: ["a"], B: ["b"] }),
    sells([["a", "k2"], ["b", "k1"]]), READ);
  assert.deepEqual(swap, []);
  // A wants B's key; B wants a free one. A is visited first but moves second.
  const chain = planMoves(
    [
      { id: "A", groupKey: "k1" },
      { id: "B", groupKey: "k2" },
    ],
    stored({ A: ["a"], B: ["b"] }),
    sells([["a", "k2"], ["b", "k3"]]), READ);
  assert.deepEqual(chain, [
    { id: "B", from: "k2", to: "k3" },
    { id: "A", from: "k1", to: "k2" },
  ]);
  // Written in that order, no two products ever hold one key; run again on
  // the moved state, nothing moves.
  const after = [
    { id: "A", groupKey: "k2" },
    { id: "B", groupKey: "k3" },
  ];
  assert.deepEqual(planMoves(after, stored({ A: ["a"], B: ["b"] }), sells([["a", "k2"], ["b", "k3"]]), READ), []);
});

test("moves: two pages that turn out to be one product are the bigger one's, whichever wording was right", () => {
  const X = "secret-lair|-|33-nonfoil-vault"; // 2 listings on 22 December 2026
  const Y = "secret-lair|-|33-fallout-nonfoil-vault"; // 160, and the page Google knew
  const existing = [
    { id: "small", groupKey: X },
    { id: "big", groupKey: Y },
  ];
  const now = sells([["s1", X], ["s2", X], ["b1", X], ["b2", X], ["b3", X]]);
  assert.deepEqual(planMoves(existing, stored({ small: ["s1", "s2"], big: ["b1", "b2", "b3"] }), now, READ), [{ id: "big", from: Y, to: X, over: "small" }]);
  // The bigger page has the key already, or they are the same size: it stays, and the other's listings join it.
  assert.deepEqual(planMoves(existing, stored({ small: ["s1", "s2"], big: ["b1"] }), now, READ), []);
  assert.deepEqual(planMoves(existing, stored({ small: ["s1", "s2"], big: ["b1", "b2"] }), now, READ), []);
  // Offers of a store that wasn't read this run may still be on the old key's side: only what is known to have left counts.
  assert.deepEqual(planMoves(existing, stored({ small: ["s1", "s2"], big: ["b1", "unread1", "unread2"] }), now, READ), []);
  // A bigger page with a listing left on its own key is still a product.
  assert.deepEqual(planMoves(existing, stored({ small: ["s1"], big: ["b1", "b2", "b3"] }), sells([["s1", X], ["b1", X], ["b2", X], ["b3", Y]]), READ), []);
});

test("moves: a page takes a free key before another page's, and never one whose holder is leaving it", () => {
  // SMALL leaves the key BIG is after for a free one, so nobody's page ends, whatever the order.
  const existing = [
    { id: "BIG", groupKey: "k1" },
    { id: "SMALL", groupKey: "k2" },
  ];
  assert.deepEqual(planMoves(existing, stored({ BIG: ["a", "b", "c"], SMALL: ["d"] }), sells([["a", "k2"], ["b", "k2"], ["c", "k2"], ["d", "k3"]]), READ), [
    { id: "SMALL", from: "k2", to: "k3" },
    { id: "BIG", from: "k1", to: "k2" },
  ]);
  // Three wordings of one product: the biggest takes it, once.
  const three = [
    { id: "A", groupKey: "a" },
    { id: "B", groupKey: "b" },
    { id: "C", groupKey: "c" },
  ];
  const prev = stored({ A: ["a1"], B: ["b1", "b2"], C: ["c1", "c2", "c3"] });
  assert.deepEqual(planMoves(three, prev, sells([["a1", "a"], ["b1", "a"], ["b2", "a"], ["c1", "a"], ["c2", "a"], ["c3", "a"]]), READ), [{ id: "C", from: "c", to: "a", over: "A" }]);
  // A swap of two pages of different sizes is still a swap.
  assert.deepEqual(planMoves(existing, stored({ BIG: ["a", "b"], SMALL: ["c"] }), sells([["a", "k2"], ["b", "k2"], ["c", "k1"]]), READ), []);
});

test("moves: an emptied page whose name's page is there ends; it never becomes the page of what a few of its listings were", () => {
  // 22 December 2026: of the 45 listings on "FINAL FANTASY VII Limit Break", 41 are the deck of the bigger page and 4 its Game Edition.
  const DECK = "commander-deck|fin|break-limit";
  const GAME = "commander-deck|fin|break-game-limit";
  const existing = [
    { id: "deck", groupKey: DECK, nameKey: DECK },
    { id: "vii", groupKey: "commander-deck|fin|break-limit-vii", nameKey: DECK },
  ];
  const now = sells([["d1", DECK], ["d2", DECK], ["d3", DECK], ["d4", DECK], ["v1", DECK], ["v2", DECK], ["v3", GAME]]);
  // The Game Edition has no page of its own yet: it gets a new one, not the address people know as the deck's.
  assert.deepEqual(planMoves(existing, stored({ deck: ["d1", "d2", "d3", "d4"], vii: ["v1", "v2", "v3"] }), now, READ), []);
  // With the bigger page under the old wording, that one takes the name's key and the smaller ends.
  assert.deepEqual(planMoves(existing, stored({ deck: ["d1"], vii: ["v1", "v2", "v3"] }), now, READ), [{ id: "vii", from: "commander-deck|fin|break-limit-vii", to: DECK, over: "deck" }]);
});

test("moves: a listing that sells the box and the pack holds both pages, and moves each to its own new key", () => {
  const existing = [
    { id: "BOX", groupKey: "fra|collector-booster-box" },
    { id: "PACK", groupKey: "fra|collector-booster" },
  ];
  const prev = stored({ BOX: ["both"], PACK: ["both"] });
  // Whichever is read first.
  assert.deepEqual(planMoves(existing, prev, sells([["both", "fra|collector-booster-box", "fra|collector-booster"]]), READ), []);
  assert.deepEqual(planMoves(existing, prev, sells([["both", "fra|collector-booster", "fra|collector-booster-box"]]), READ), []);
  // The set's code changed: the pack's page is the pack's, not the box's.
  assert.deepEqual(planMoves(existing, prev, sells([["both", "rfr|collector-booster-box", "rfr|collector-booster"]]), READ), [
    { id: "BOX", from: "fra|collector-booster-box", to: "rfr|collector-booster-box" },
    { id: "PACK", from: "fra|collector-booster", to: "rfr|collector-booster" },
  ]);
  const drop = [{ id: "FOIL", groupKey: "secret-lair|-|foil-kexp" }];
  assert.deepEqual(planMoves(drop, stored({ FOIL: ["both"] }), sells([["both", "secret-lair|-|kexp-music-nonfoil", "secret-lair|-|foil-kexp-music"]]), READ), [
    { id: "FOIL", from: "secret-lair|-|foil-kexp", to: "secret-lair|-|foil-kexp-music" },
  ]);
});

test("offer refs: the same hash the database computes (md5 of 'store url', 16 hex)", () => {
  // Postgres: SELECT left(md5('pokebox https://pokebox.example/products/x'), 16)
  assert.equal(offerRef("pokebox", "https://pokebox.example/products/x"), "7be11a29113a75c4");
  assert.match(offerRef("tcgplayer", "https://www.tcgplayer.com/product/1/x"), /^[0-9a-f]{16}$/);
  assert.notEqual(offerRef("a", "https://x"), offerRef("b", "https://x"));
});

test("renames: TCGplayer's name if it has one, else the name most listings give", () => {
  assert.equal(pickName([{ name: "30th Celebration 1x Mini Tin", marketplace: false }, { name: "30th Celebration Mini Tin", marketplace: true }]), "30th Celebration Mini Tin");
  assert.equal(
    pickName([
      { name: "Checklane Blister (Drifloon) | ME01", marketplace: false },
      { name: "Mega Evolution Checklane Blister Drifloon", marketplace: false },
      { name: "Mega Evolution Checklane Blister Drifloon", marketplace: false },
    ]),
    "Mega Evolution Checklane Blister Drifloon",
  );
  assert.equal(pickName([]), null);
});

test("a feed that fails after page 1 is marked cut off, not read as a small catalogue", async () => {
  const realFetch = globalThis.fetch;
  const page = (n: number) => ({ products: Array.from({ length: n }, (_, i) => ({ handle: `p${i}`, title: `Box ${i}`, variants: [{ price: "10.00", available: true }] })) });
  try {
    globalThis.fetch = (async (url: string) => {
      const u = new URL(url);
      if (u.pathname === "/robots.txt") return new Response("", { status: 404 });
      if (u.searchParams.get("page") === "1") return new Response(JSON.stringify(page(250)), { status: 200 });
      return new Response("upstream timeout", { status: 504 });
    }) as typeof fetch;
    const r = await readShopifyCollection("https://cut.example", "pokemon-sealed", { country: "AU" });
    assert.equal(r.ok, true);
    assert.equal(r.products.length, 250);
    assert.equal(r.truncatedAtPage, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("short reads: refused the first time, accepted for a store when the last run saw the same", () => {
  const rows = (n: number) => Array.from({ length: n }, () => ({}) as StoreRead["rows"][number]);
  const cut = { store, rows: rows(180), partial: "feed cut off at page 2 of pokemon" };
  assert.deepEqual(distrustRead(cut, 400, null), { reason: cut.partial, accept: false });
  assert.equal(distrustRead(cut, 400, "feed cut off at page 2 of pokemon; kept the previous rows")?.accept, true);
  assert.equal(distrustRead(cut, 400, "coverage dropped from 400 to 150 offers; kept the previous rows")?.accept, false);

  // A store's main collection failed and only a side collection read: 243 → 16.
  assert.equal(distrustRead({ store, rows: rows(16) }, 243, null)?.accept, false);
  assert.equal(distrustRead({ store, rows: rows(16) }, 243, "coverage dropped from 243 to 17 offers; kept the previous rows")?.accept, true);
  assert.equal(distrustRead({ store, rows: rows(130) }, 243, null), null); // a real sell-out, not a broken read
  assert.equal(distrustRead({ store, rows: rows(3) }, 15, null), null); // too small to judge
  assert.equal(distrustRead({ store, rows: rows(0) }, 0, null), null); // a new store

  // A marketplace's short read is never waved through: its rows are kept until pruned.
  const tcg = { store: TCGPLAYER, rows: rows(14) };
  assert.equal(distrustRead(tcg, 1578, null)?.accept, false);
  assert.equal(distrustRead(tcg, 1578, "coverage dropped from 1578 to 14 offers; kept the previous rows")?.accept, false);
});

// Beaches TCG's whole Pokémon collection as its live feed served it on 2026-10-19
// (/collections/pokemon-tcg/products.json, trimmed to handle, title and variants),
// through the importer's own read and rowsFromReads: the store's dry run.
test.skip("(Pokémon fixture; Beaches TCG is not in the MTG registry — rewrite with an MTG store fixture) a new store's live feed: Beaches TCG lists its English sealed product and nothing else", async () => {
  const store = STORE_BY_KEY.get("beachestcg")!;
  assert.deepEqual(store, {
    key: "beachestcg",
    name: "Beaches TCG",
    base: "https://beachestcg.com.au",
    market: "AU",
    platform: "shopify",
    country: "AU",
    collections: ["pokemon-tcg"],
  });
  const feed = readFileSync(new URL("./fixtures/beachestcg-pokemon-tcg-2026-10-19.json", import.meta.url), "utf8");
  const realFetch = globalThis.fetch;
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    const u = new URL(url);
    if (u.pathname === "/robots.txt") return new Response("", { status: 404 });
    asked.push(`${u.pathname}?${u.searchParams}`);
    return new Response(feed, { status: 200 });
  }) as typeof fetch;
  const read = await readShopifyCollection(store.base, store.collections[0], { country: store.country }).finally(() => {
    globalThis.fetch = realFetch;
  });
  // One page (54 products, under 250), in A$ (?country=AU).
  assert.deepEqual(asked, ["/collections/pokemon-tcg/products.json?limit=250&page=1&country=AU"]);
  assert.equal(read.products.length, 54);

  const rows = rowsFromReads(store, [read]);
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.title, r.identity.groupKey])), {
    "Chaos rising toxel blister": "blister|me4|toxel",
    "Pokemon 30th Anniversary Booster Pack": "cel30|booster-pack",
    "Pokemon 30th Anniversary Binder Collection": "collection|cel30|binder",
    "Pokemon 30th Anniversary Poster Collection": "collection|cel30|poster",
    "Pokemon 30th Anniversary Knock Out Collection": "collection|cel30|knock-out",
    "Pokemon 30th anniversary ETB": "cel30|etb",
    "Pokémon TCG: First Partner Illustration Collection—Series 2- 2 PER PERSON LIMIT": "collection|-|first-illustration-partner-series2",
    "journey together 3 pk blister": "blister|sv9|",
    "Pokemon Mega Greninja ex Premium Collection": "collection|-|ex-greninja-mega",
    "Pokemon Pitch Black Elite Trainer Box": "me5|etb",
    "Pokemon Pitch Black Booster Box": "me5|booster-box",
    "Pokemon Pitch Black Booster Bundle": "me5|booster-bundle",
    "Pokemon Pitch Black Three Booster Blister": "blister|me5|",
    "Pokemon Pitch Black Single Booster Pack": "me5|booster-pack",
    "Pokemon Mega Zygarde ex Premium Collection": "collection|-|ex-mega-zygarde",
    "Pokemon Chaos Rising Three Booster Blister": "blister|me4|",
    "Pokemon Chaos Rising ETB": "me4|etb",
    "Pokemon Chaos Rising Booster Bundle": "me4|booster-bundle",
    "Pokemon Chaos Rising Booster box": "me4|booster-box",
    "Stella Crown Booster pack": "sv7|booster-pack",
    "Destined Rivals - Booster Pack": "sv10|booster-pack",
    "Mega Evolution - Booster Pack": "me1|booster-pack",
    "Surging Sparks - Booster Pack": "sv8|booster-pack",
    "Journey Together - Booster Pack": "sv9|booster-pack",
    "Phantasmal Flames - Booster Pack": "me2|booster-pack",
    "Ascended Heroes - Elite Trainer Box": "me2pt5|etb",
    "Raikou - 2 Pack Blister": "blister|-|2pack-raikou",
    "Ascended Heroes - 2 pack blisters": "blister|me2pt5|2pack",
    "Perfect Order - Elite Trainer Box": "me3|etb",
    "Perfect Order - Three Booster Blister": "blister|me3|",
    "Perfect Order - Booster Box": "me3|booster-box",
    "Perfect Order - Booster Bundle": "me3|booster-bundle",
  });
  // Of five products in stock, only one is English sealed product: two accessories, two Japanese.
  assert.deepEqual(
    rows.filter((r) => r.inStock).map((r) => [r.title, r.priceCents]),
    [["Chaos rising toxel blister", 1199]],
  );
  // Everything else is refused, and why.
  const listed = new Set(rows.map((r) => r.title));
  const refused = Object.fromEntries(
    read.products.filter((p) => !listed.has(p.title)).map((p) => [p.title, ((id) => (isIdentity(id) ? id.groupKey : id))(identify(p.title))]),
  );
  assert.deepEqual(refused, {
    "Ultra pro pikachu top loaders plus sleeves 25 pack": "accessory",
    "nahil zero Booste box Japanese": "foreign",
    "Lost abyss Japanese booster pack": "foreign",
    "Ultra Pro Playmat Mega Charizard X & Mega Charizard Y": "accessory",
    // Greninja ex or Sylveon ex Box: one of two products.
    "Pokemon 30th anniversary ex box assorted": "vague",
    "Pokemon 30th anniversary Tech Sticker Pack": "accessory",
    // The Charizard ex Special Collection by its photo, which the title alone would file as the Premium Collection.
    "Pokemon - Charizard Ex Box": "vague",
    // Black or White Kyurem? (The photo is the Black.) Never a page of its own.
    "Pokemon Kyurem ex box": "vague",
    "Stella miracle Japanese pack": "foreign",
    // No tin is called "Mega Gengar" (it is probably the Mega Moonlit Tin): never a page of its own.
    "Mega Gengar tin": "vague",
    "mega brave Japanese booster box": "foreign",
    "Mega Dream Booster box  Japanese": "foreign",
    "Ninja Spinner Booster Box Japanese": "foreign",
    // Japanese too (its description says so): no English set has the name.
    "Pokemon Ninja Spinner booster pack": "no-set",
    "Terastal Festival ex JPN - Booster Box": "foreign",
    "Terastal Festival ex JPN - Booster Pack": "foreign",
    "Inferno X JPN - Booster Pack": "foreign",
    "Mega Symphonia JPN - Booster Pack": "foreign",
    "Mega Brave JPN - Booster Pack": "foreign",
    "Mega Dream JPN - Booster Pack": "foreign",
    "Nihil Zero JPN - Booster Pack": "foreign",
    // Mega Charizard X or Y: one of two products.
    "Mega Charizard Tin - Assorted": "vague",
  });
});

test("an in-stock all-nines placeholder price is written as sold out; a real ask near the market is kept", () => {
  const reads = [
    readOf("a", [{ title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 27000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 90000 }]),
    readOf("b", [{ title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 28000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 95000 }]),
    readOf("c", [{ title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 29000 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 100000 }]),
    readOf("d", [{ title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 99999 }, { title: "Magic: The Gathering - Kaldheim Collector Booster Box", cents: 99999 }]), // 3.5x the box: demoted; a Kaldheim box at $999.99 is near its market: kept
    readOf("e", [{ title: "Magic: The Gathering - Reality Fracture Play Booster Box", cents: 99999, inStock: false }]), // already sold out: untouched
    readOf("alone", [{ title: "Magic: The Gathering - Final Fantasy Play Booster Box", cents: 99999 }]), // no market to judge $999.99 by: kept
    readOf("big", [{ title: "Magic: The Gathering - Final Fantasy Play Booster Box", cents: 999999 }]), // US$9,999.99: demoted
    readOf("hub", [{ title: "The Lost Caverns of Ixalan Commander Deck - Ahoy Mateys", cents: 999900 }]), // A$9,999.00, thecardhubaustralia, the only one in stock: demoted
  ];
  assert.equal(demotePlaceholderPrices(reads), 3);
  assert.ok(!reads[3].rows[0].inStock, "its row stays, as sold out");
  assert.ok(reads[3].rows[1].inStock);
  assert.ok(reads[5].rows[0].inStock);
  assert.ok(!reads[6].rows[0].inStock);
  assert.ok(!reads[7].rows[0].inStock);
});

test("a box that its shop titles as one booster is priced as the box; a dear pack, and a title that says pack, are not (2026-12-22)", () => {
  const market = (key: string, pack: number, box: number) =>
    readOf(key, [
      { title: "Magic: The Gathering - Star Trek - Play Booster Pack", cents: pack },
      { title: "Magic: The Gathering - Star Trek - Play Booster Box", cents: box },
      { title: "Magic: The Gathering - Star Trek - Collector Booster Pack", cents: 3999 },
      { title: "Magic: The Gathering - Star Trek - Collector Booster Box", cents: 45000 },
    ]);
  const reads = [
    market("a", 599, 14500),
    market("b", 649, 14999),
    market("c", 699, 15999),
    // mypops' and derpycards' own titles; the second shop also sells the pack, and keeps it.
    readOf("mypops", [{ title: "Magic The Gathering (MTG): Star Trek\u2122 Play Booster", cents: 19999 }, { title: "Magic The Gathering (MTG): Star Trek\u2122 Collector Booster *PREORDER*", cents: 65999 }]),
    readOf("both", [{ title: "Magic the Gathering - Star Trek Play Booster", cents: 14800 }, { title: "Star Trek Play Booster Pack", cents: 625 }]),
    readOf("lot", [{ title: "Star Trek Play Booster Pack", cents: 14500 }]), // says pack: thrown out later as a price, never the box
    readOf("dear", [{ title: "Magic the Gathering - Star Trek Play Booster", cents: 2900 }]), // under five packs
    readOf("two", [{ title: "Star Trek Collector Booster & Play Booster", cents: 45000 }]), // two lines: which box is not said
  ];
  const keys = (r: StoreRead) => r.rows.map((x) => `${x.identity.groupKey} ${x.priceCents}`).sort();
  assert.equal(boxesTitledAsPacks(reads), 3);
  assert.deepEqual(keys(reads[3]), ["trk|collector-booster-box 65999", "trk|play-booster-box 19999"]);
  assert.equal(reads[3].rows[0].identity.name, "Star Trek Play Booster Box");
  assert.deepEqual(keys(reads[4]), ["trk|play-booster 625", "trk|play-booster-box 14800"]);
  assert.deepEqual(keys(reads[5]), ["trk|play-booster 14500"]);
  assert.deepEqual(keys(reads[6]), ["trk|play-booster 2900"]);
  assert.deepEqual(keys(reads[7]), ["trk|collector-booster 45000"]);
  assert.deepEqual(keys(reads[0]), ["trk|collector-booster 3999", "trk|collector-booster-box 45000", "trk|play-booster 599", "trk|play-booster-box 14500"]);
});

// ── Reddit feedback, 2026-12-21: the lowest price must be one you can buy ─────

test("a $94 offer that sells out or becomes $108 leaves every summary at the next refresh", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const seen = new Date(now - 3600_000);
  const us = STORES.filter((s) => s.market === "US").slice(0, 3).map((s) => s.key);
  assert.equal(us.length, 3);
  const before = [
    { store: "tcgplayer", priceCents: 9400, inStock: true, lastSeen: seen },
    { store: us[0], priceCents: 10495, inStock: true, lastSeen: seen },
    { store: us[1], priceCents: 11000, inStock: true, lastSeen: seen },
    { store: us[2], priceCents: 9900, inStock: true, lastSeen: seen },
  ];
  assert.equal(productStat(before, now).lowestPriceCents, 9400);
  // TCGplayer's $94 listing sold and its next-cheapest is $108; the $99 store sold out.
  const after = before.map((o) => (o.store === "tcgplayer" ? { ...o, priceCents: 10800 } : o.store === us[2] ? { ...o, inStock: false } : o));
  const stat = productStat(after, now);
  assert.equal(stat.lowestPriceCents, 10495, "the old $94 and the sold-out $99 are gone from the low");
  assert.equal(stat.inStockStores, 2, "the sold-out store leaves the shop count");
  assert.equal(stat.medianOpenCents, Math.round((10495 + 11000) / 2), "and the median");
  // Nothing buyable left: no low, no in-stock count (the price history is a separate file and keeps its days).
  const none = productStat(after.map((o) => ({ ...o, inStock: false })), now);
  assert.equal(none.lowestPriceCents, null);
  assert.equal(none.inStockStores, 0);
  assert.equal(none.medianOpenCents, null);
  assert.equal(none.marketplaceOpen, false);
});

test("a store not read for OFFER_STALE_H drops out of the low, the shop count and the median", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const us = STORES.filter((s) => s.market === "US").slice(0, 3).map((s) => s.key);
  const fresh = new Date(now - 6 * 3600_000);
  const stale = new Date(now - OFFER_STALE_MS - 60_000);
  const stat = productStat(
    [
      { store: us[0], priceCents: 9000, inStock: true, lastSeen: stale },
      { store: us[1], priceCents: 10000, inStock: true, lastSeen: fresh },
      { store: us[2], priceCents: 12000, inStock: true, lastSeen: fresh },
    ],
    now,
  );
  assert.equal(stat.lowestPriceCents, 10000);
  assert.equal(stat.inStockStores, 2);
  assert.equal(stat.medianOpenCents, 11000);
  assert.ok(OFFER_STALE_MS <= 24 * 3600_000, "at most four missed six-hourly reads");
});

test("a failed read writes nothing, so it never advances an offer's last successful check", () => {
  const store = STORES[0];
  const now = new Date("2026-12-21T12:00:00Z");
  const row = { identity: { groupKey: "k" }, title: "Box", url: "https://x.example/p", priceCents: 100, inStock: true, imageUrl: null };
  const ids = new Map([["k", "P"]]);
  assert.equal(offerRowsForRead({ ok: false, store, rows: [row] as never }, ids, now), null);
  const ok = offerRowsForRead({ ok: true, store, rows: [row] as never }, ids, now);
  assert.equal(ok?.length, 1);
  assert.equal(ok?.[0].lastSeen, now);
  assert.equal(ok?.[0].productId, "P");
});
