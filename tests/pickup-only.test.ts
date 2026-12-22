import { test } from "node:test";
import assert from "node:assert/strict";
import { isCounterTagged, isPickupOnly, isTitledNotPosted, pickupText } from "../src/lib/pickup-only";
import { priceOf, rowsFromReads } from "../src/lib/importer";
import type { OptionProduct } from "../src/lib/listing-options";
import { wooProduct, type FeedProduct, type WooProductRaw } from "../src/lib/feeds";
import type { StoreConfig } from "../src/lib/stores";

// Real store wordings (2026-11-05, after a visitor reported a pre-order shown with a shipping price that its store page says is
// collected in store). A rule here may only refuse more, never loosen.
const PICKUP_ONLY = [
  "Magic: The Gathering | Star Trek - Play Booster Display - LOCAL PICKUP ONLY",
  "Edge of Eternities Bundle (In-Store Pickup Only)",
  "Final Fantasy Collector Booster Box - Store Pickup Only - Limit 1",
  "Tarkir Dragonstorm Play Booster Box – pick up only",
  "Innistrad Remastered Draft Booster Box - IN STORE ONLY",
  "Commander deck - Click & Collect only",
  "Secret Lair Bundle *collection only*",
  "Avatar Bundle - available for local pickup only",
  "Pre-release kit. This item is only available for pickup at our Richmond store.",
  "This product is for in-store collection only and cannot be shipped.",
  "Note: this preorder cannot be shipped. Collect from the shop from Friday.",
  "No shipping on this item: pickup in store only.",
  "Sealed case - This item does not ship.",
  "Pokémon TCG | Mega Moonlit Tin **In-Store Pick-Up and Purchase Only**", // Accidentally Cool Games, 22 December 2026
  "Retrait boutique uniquement", // La règle du jeu (France), a tag on 91 products, 22 December 2026
  "LOCAL PICK UP/DELIVERY ONLY.", // LVLUP Games (Canada), on its Limit Break Game Edition deck, 22 December 2026
  "POKEMON - UNOVA HEAVY HITTERS PREMIUM COLLECTION (IN STORE, NO SHIP))", // Cellys Sports (Canada), 22 December 2026
];

const POSTED = [
  "Magic: The Gathering | Star Trek - Play Booster Display",
  "Star Trek Bundle - Free shipping over $100",
  "Pickup available at Kingston Square, usually ready in 2 hours. Shipping: Nov 6.",
  "Play Booster Box. No shipping fees in the US!",
  "Collector Booster Box - Ships Nov 7. Local pickup also available.",
  "Pre-order: cannot be shipped to PO boxes. Cannot be shipped outside the US.",
  "We do not ship internationally. This item will not ship until release day.",
  "Collection: Final Fantasy. Only one per customer.",
  "In store and online. Free local pickup or flat-rate postage.",
  "Commander Collection: Green premium edition",
  "Edge of Eternities Bundle - releases Nov 6th; ships on release",
  "Free local pick up or delivery only $5",
  "There is no ship date yet for this pre-order.",
];

test("pickup-only wordings are refused", () => {
  for (const t of PICKUP_ONLY) assert.equal(isPickupOnly(t), true, t);
});

test("posted listings, and pickup merely offered, are kept", () => {
  for (const t of POSTED) assert.equal(isPickupOnly(t), false, t);
});

// Real titles, read on 22 December 2026.
test("a title labelled for locals, or for the shop's stream, is not a box anyone can have posted", () => {
  for (const t of [
    "Nauctis: The Sunken Realm - Collector Booster Display | PREORDER 29 JAN - LOCAL ONLY - 1 PER CUSTOMER", // Ronin Games (Australia)
    "Pokemon 30th Celebration Greninja EX Box - LIVESTREAM ONLY", // Roboskillz (US): "Product purchases are to be opened during livestream."
    "Pokémon TCG: XY Evolutions [Mega Charizard Y] ETB (LIVE RIP ONLY)", // Sunny's Card Shop (US)
    "Magic: The Gathering - Final Fantasy Collector Booster Box (Cassius Marsh Stream Only)", // Cash Cards Unlimited (US)
    "MTG The Hobbit - Collector Booster Pack [Local Pick-Up]", // Accidentally Cool Games (US)
    "Mega Charizard X ex Ultra-Premium Collection Pokemon TCG IN STORE PICKUP", // Draw For Turn (Canada)
    "LIVE STREAM - Aetherdrift - Collector Booster Box", // TKO Toy Co (Canada)
    "Pokémon: Mega Evolution: Perfect Order - Booster Box (LOCAL ONLY - LIMIT 1)", // BGE Tabletop (US)
  ])
    assert.equal(isTitledNotPosted(t), true, t);
  for (const t of [
    "POKEMON - MEGA FORCES TIN (IN STOCK IN STORE)", // Cellys Sports: "Add to cart" like its other boxes
    "Black Bolt - Booster Bundle - £5 cheaper in store",
    "Pokemon - Booster Box - 30 Packs - S7R Blue Sky Stream",
    "Blue Sky Stream Only",
    "Final Fantasy Commander Deck (Limit Break) | Magic: The Gathering",
    "Free local pickup: Bloomburrow Play Booster Box",
  ])
    assert.equal(isTitledNotPosted(t), false, t);
});

test("pickupText joins the title, tags and HTML description", () => {
  const text = pickupText(["Star Trek Bundle", "preorders, sealed", "<p>Pre-order.</p><p><strong>In-store pickup only.</strong></p>", null]);
  assert.equal(isPickupOnly(text), true);
  assert.equal(isPickupOnly(pickupText(["Star Trek Bundle", "pickup-only-tag-not-present", null])), false);
});

function prod(variants: FeedProduct["variants"], extra: Partial<FeedProduct> = {}): FeedProduct {
  return { id: "p", title: "Star Trek Play Booster Box", url: "https://s1.example/products/p", imageUrl: null, currency: null, variants, ...extra };
}

const BOX: OptionProduct = { type: "play-booster-box", groupKey: "trk|play-booster-box", set: null };

test("a variant the store never posts (requires_shipping false) is never the price; a pickup-only product has none", () => {
  // the posted variant is dearer: it is still the listing, and the pickup price is never shown with postage
  assert.deepEqual(priceOf(prod([{ priceCents: 10000, available: true, requiresShipping: false }, { priceCents: 11500, available: true, requiresShipping: true }]), 1000, BOX), {
    priceCents: 11500,
    inStock: true,
  });
  assert.equal(priceOf(prod([{ priceCents: 10000, available: true, requiresShipping: false }]), 1000, BOX), null);
  // a feed that does not say (Woo, older Shopify) is posted, as before
  assert.deepEqual(priceOf(prod([{ priceCents: 10000, available: true }]), 1000, BOX), { priceCents: 10000, inStock: true });
  assert.equal(priceOf(prod([{ priceCents: 10000, available: true, requiresShipping: true }], { pickupOnly: true }), 1000, BOX), null);
});

test("the importer leaves a pickup-only product out of the store's rows", () => {
  const store: StoreConfig = { key: "s1", name: "Store One", base: "https://s1.example", market: "US", platform: "shopify", country: "US", collections: ["mtg-sealed"] };
  const rows = rowsFromReads(store, [
    {
      handle: "mtg-sealed",
      ok: true,
      products: [
        prod([{ priceCents: 10000, available: true, requiresShipping: true }], { id: "a", url: "https://s1.example/products/a", pickupOnly: true }),
        prod([{ priceCents: 10500, available: true, requiresShipping: true }], { id: "b", url: "https://s1.example/products/b", title: "Star Trek Bundle" }),
      ],
    },
  ]);
  assert.deepEqual(
    rows.map((r) => r.url),
    ["https://s1.example/products/b"],
  );
});

// Until 2026-12-22 the reader of WooCommerce shops never looked at a product's tags, so a shop that says it there was believed.
test("a WooCommerce shop's own tag says it: in store only, collected only, over the counter", () => {
  const woo = (over: Partial<WooProductRaw>): WooProductRaw => ({
    id: 136281,
    name: "Magic Lorwyn Eclipsed Collector Booster Pack",
    type: "simple",
    permalink: "https://www.northeastgamesandhobbies.com/shop/trading-card-games/magic-lorwyn-eclipsed-collector-booster-pack/",
    is_in_stock: true,
    is_purchasable: true,
    description: "",
    short_description: "",
    prices: { price: "3799", currency_code: "USD", currency_minor_unit: 2 },
    ...over,
  });
  // Northeast Games & Hobbies tags its counter's price list "In Store"; what carries another tag or none it posts.
  assert.equal(wooProduct(woo({ tags: [{ name: "Booster Pack" }, { name: "In Store" }] }))?.pickupOnly, true);
  assert.equal(wooProduct(woo({ tags: [{ name: "Booster Pack" }] }))?.pickupOnly, false);
  assert.equal(wooProduct(woo({}))?.pickupOnly, false);
  // Anywhere else "In Store" can mean "in stock": only that shop's tag counts.
  const elsewhere = "https://games.example/product/magic-lorwyn-eclipsed-collector-booster-pack/";
  assert.equal(wooProduct(woo({ permalink: elsewhere, tags: [{ name: "In Store" }] }))?.pickupOnly, false);
  assert.equal(isCounterTagged(elsewhere, ["In Store"]), false);
  // A tag that says it in full counts at every shop, as it always has on Shopify.
  assert.equal(wooProduct(woo({ permalink: elsewhere, tags: [{ name: "Retrait boutique uniquement" }] }))?.pickupOnly, true);
  assert.equal(wooProduct(woo({ permalink: elsewhere, tags: [{ name: "In-Store Only" }] }))?.pickupOnly, true);
  assert.equal(wooProduct(woo({ permalink: elsewhere, tags: [{ name: "Raffle" }] }))?.inviteOnly, true);
  assert.equal(wooProduct(woo({ permalink: elsewhere, name: "Lorwyn Eclipsed Collector Booster Pack (LOCAL ONLY)" }))?.pickupOnly, true);
  // A tag that only sorts the shelf is no refusal.
  assert.equal(wooProduct(woo({ permalink: elsewhere, tags: [{ name: "Online Only" }, { name: "Cartes à collectionner" }, { name: "Games Workshop" }] }))?.pickupOnly, false);
});
