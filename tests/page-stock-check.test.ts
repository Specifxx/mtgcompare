import { test } from "node:test";
import assert from "node:assert/strict";
import { nextClosedShops, pageStockVerdict, policyPostsNothing, shopRefusal } from "../src/lib/page-stock-check";
import { closedHosts } from "../src/lib/closed-shops";
import { demoteListedShops, demoteShopsThatPostNothing, verifyCheapestPages, type ImportRow, type StoreRead } from "../src/lib/importer";
import { RateLimitedError } from "../src/lib/scrape-http";

const page = (text: string) => `<script>var t='We are not shipping any orders.';</script><header>${text}</header><main><h1>Star Trek Play Booster Box</h1><button>Add to cart</button></main>`;

// Read on the shops' own pages on 2026-12-22. A visitor who cannot walk in cannot buy from any of them.
test("a shop that takes no orders, or posts none, is refused in its own words", () => {
  for (const [h, why] of [
    ["Our online store is not currently accepting orders until we can ensure the shop is adequately stocked!", "takes no orders online"], // Columbus Card Shop
    ["We are currently doing in-store pickup only. We are not shipping any orders.", "in-store pickup only"], // Larry's Game Store
    ["WE ARE CURRENTLY NOT SHIPPING ORDERS. LOCAL PICKUP ONLY.", "in-store pickup only"],
    ["All online orders are for in-store pickup at Cedar Falls or Cedar Rapids.", "in-store pickup only"], // Dark Vassal Gaming
    ["Shipping Methods: We do not ship Hold Time: Orders not picked up after 14 days will be cancelled", "in-store pickup only"], // Common Ground Games
    ["How To Get: All items are in-store pick up only.", "in-store pickup only"], // Game Realm
    ["Due to limited stock, we only offer store pick up", "in-store pickup only"], // Twin Moons
    ["All orders are in-store pickup only.", "in-store pickup only"], // Total Escape Games
    ["This product is available for purchase in store only. Online ordering is unavailable.", "takes no orders online"], // Red Raccoon Games: on every product
  ])
    assert.equal(shopRefusal(page(h)), why, h);
});

test("a shop that posts is believed, whatever else it says about pickup and shipping", () => {
  for (const h of [
    "Free in-store pickup", // the theme script above says "not shipping any orders": only what the page shows counts
    "(Local Pick-Up Only) Modern Horizons 3 Play Booster Box",
    "Warehouse - Shipping Only In stock Flagstaff - In Store Pickup Only Out of stock",
    "We do not ship internationally.",
    "We don't ship on weekends or holidays.",
    "We do not ship to P.O. Boxes.",
    "Order online, pick up at Cedar Falls or Cedar Rapids",
    "Shipping is currently on pause until December 30th. Orders placed now go out then.",
    "We are not shipping orders until January 2nd.",
    "All online orders are for store pickup or delivery.",
    "We are offering local pickup only on booster cases.",
    "Our website is not accepting orders from outside Canada.",
  ])
    assert.equal(shopRefusal(page(h)), null, h);
});

const policy = (text: string) => `<nav>Home Magic Contact</nav><h1>Shipping policy</h1><div class="rte"><p>${text}</p></div>`;
test("a shipping policy that says nothing is posted is read as that, and no other is", () => {
  for (const t of [
    "Shipping is not available at this time.", // Cosmic Games
    "We are currently only offering in-store pickup", // Gamer's Gauntlet
    "We currently do not ship orders. All orders placed online are for pick-up only.", // Balance Gaming
    "Currently Common Ground Games does not ship and our website orders are for in-store pickup only.",
  ])
    assert.equal(policyPostsNothing(policy(t)), true, t);
  for (const t of [
    "We only ship to within Australia.", // Raptor Games: its cart quoted nothing on 21 December, and it ships
    "FREE Shipping Over $200. FREE In-Store Pick Up.", // PVP Shoppe, the same
    "International shipping is not available at this time.",
    "Case orders are for pickup only.",
  ])
    assert.equal(policyPostsNothing(policy(t)), false, t);
});

function read(key: string, rows: [string, number, boolean?][], platform = "shopify"): StoreRead {
  const mk = ([path, priceCents, inStock = true]: [string, number, boolean?]): ImportRow =>
    ({ identity: { groupKey: path } as never, title: path, url: `https://${key}.example/products/${path}`, priceCents, inStock, imageUrl: null });
  return { store: { key, name: key, base: `https://${key}.example`, market: "US", platform } as never, ok: true, error: null, rows: rows.map(mk), products: rows.length, rediscovered: false, ms: 0 };
}

test("one page a shop, the policy only when its cart quoted nothing, and every row goes", async () => {
  const reads = [
    read("larrys", [["box", 9000], ["pack", 500], ["old", 100, false]]),
    read("gauntlet", [["box", 9100]]),
    read("silentcart", [["box", 9200]]),
    read("quoted", [["box", 9300]]),
    read("woo", [["box", 9400]], "woocommerce"),
    read("down", [["box", 9500]]),
    read("soldout", [["box", 9600, false]]),
  ];
  const pages: Record<string, string> = {
    "https://larrys.example/products/pack": page("We are not shipping any orders."),
    "https://gauntlet.example/products/box": page("Welcome"),
    "https://gauntlet.example/policies/shipping-policy": policy("We are currently only offering in-store pickup"),
    "https://silentcart.example/products/box": page("Welcome"),
    "https://silentcart.example/policies/shipping-policy": policy("Orders ship in 2 days."),
    "https://quoted.example/products/box": page("Welcome"),
    "https://woo.example/products/box": page("Welcome"),
  };
  const asked: string[] = [];
  const out = await demoteShopsThatPostNothing(
    reads,
    async (u) => {
      asked.push(u.replace("https://", "").replace(".example", ""));
      return pages[u] ?? null;
    },
    (key) => key === "quoted",
  );
  assert.deepEqual(out, [
    { store: "gauntlet", why: "its shipping policy says nothing is posted" },
    { store: "larrys", why: "in-store pickup only" },
  ]);
  assert.deepEqual(reads.map((r) => r.rows.map((x) => x.inStock)), [[false, false, false], [false], [true], [true], [true], [true], [false]]);
  assert.deepEqual(asked.sort(), [
    "down/policies/shipping-policy",
    "down/products/box",
    "gauntlet/policies/shipping-policy",
    "gauntlet/products/box",
    "larrys/products/pack",
    "quoted/products/box",
    "silentcart/policies/shipping-policy",
    "silentcart/products/box",
    "woo/products/box",
  ]);
});

test("the list TCG Prices reads keeps a shop for three days after its own pages last said it takes no orders", () => {
  const now = new Date("2026-12-22T09:00:00Z");
  const before = { larrys: "2026-12-22T03:00:00.000Z", unread: "2026-12-20T09:00:00.000Z", reopened: "2026-12-19T08:59:00.000Z", broken: "?" };
  assert.deepEqual(nextClosedShops(before, ["larrys", "cosmic"], now), {
    cosmic: "2026-12-22T09:00:00.000Z",
    larrys: "2026-12-22T09:00:00.000Z",
    unread: "2026-12-20T09:00:00.000Z",
  });
  assert.deepEqual(nextClosedShops({}, [], now), {});
});

test("RiftCompare's daily list closes a shop our own check does not know", async () => {
  const now = new Date("2026-12-22T21:00:00Z");
  const at = "2026-12-22T15:20:00.000Z";
  const list = {
    at,
    read: 1616,
    shops: {
      "gglehi.example": { at, says: "We are only able to ship TCG singles at this time.", posts: ["singles"] }, // Game Grid Lehi, on every page
      "boxes.example": { at, says: "We do not ship single cards.", posts: ["sealed"] },
      "open.example": { at: "2026-12-19T15:20:00.000Z", says: "We do not offer shipping" }, // three days ago, and not since
    },
  };
  const closed = await closedHosts(now, async () => list);
  assert.deepEqual([...closed.keys()], ["gglehi.example"]);
  const reads = [read("gglehi", [["a", 7500], ["b", 9500, false]]), read("open", [["a", 7600]])];
  assert.deepEqual(demoteListedShops(reads, closed), ["gglehi"]);
  assert.deepEqual(reads.map((r) => r.rows.map((x) => x.inStock)), [[false, false], [true]]);
  assert.equal((await closedHosts(now, async () => null)).size, 0, "a list that cannot be read closes nobody");
  assert.equal((await closedHosts(now, async () => Promise.reject(new Error("timeout")))).size, 0);
});

// The listing's own page with its title and its order form; `said` stands below them, `above` before the page's own part.
const ITEM = "https://shop.example/products/bloomburrow-play-booster-box?variant=11";
const ORDER = '<button type="submit" name="add">Add to cart</button>';
const itemPage = (said: string, above = "", order = ORDER) =>
  `<html class="no-js"><body>${above}<main><h1>Bloomburrow Play Booster Box</h1><form action="/cart/add"><input type="hidden" name="id" value="11">${order}</form>${said}</main></body></html>`;

// Each stood on the page of a box the shop posts, read on 2026-12-22 (330 of the 9,729 pages opened).
test("words that are not about the item, or that the shop hides, do not refuse it", () => {
  for (const [who, html] of [
    ["Gameology, on every page", itemPage('<div class="delivery-pickup-tab__content-bottom inStockPickupOnly hidden"><p>CLICK &amp; COLLECT / BUY IN STORE ONLY</p><p>Currently, this item is only available for Click &amp; Collect or Buy In Store.</p></div>')],
    ["Goblin Games, a menu", itemPage("", '<nav><ul><li><a href="/collections/spray">Citadel Colour - Spray Primer (In Store Only)</a></li></ul></nav>')],
    ["Mana Market, a product shown in the menu", itemPage("", '<header><a href="/products/magic-reality-fracture-play-booster-box-preorder" class="mega-menu-featured-product"><div class="instore-only-notice instore-only-notice--overlay" role="alert"><strong class="instore-only-notice__title">In-Store Pickup Only</strong></div></a></header>')],
    ["Gamelandia, a banner", itemPage("", '<div class="announcement-bar__message"><a class="announce-btn" href="/collections/30th">Pokemon 30th UPCs Are Here! AVAILABLE IN-STORE ONLY</a></div>')],
    ["Nova Games, another product", itemPage('<div class="grid__item"><div class="grid-view-item"><a href="/collections/best-selling-collection/products/origins-booster-pack"><p>Origins - Booster Pack +++IN-STORE ONLY - LIMIT THREE+++</p></a></div></div>')],
    ["The Adventurers Guild, another product", itemPage('<div class="card"><a href="/products/prerelease-entry">Prerelease Entry THIS IS INSTORE ONLY, THIS IS ONLY FOR THE EVENT!!</a></div>')],
    ["1 Collectibles, another product", itemPage('<div class="product-item"><a href="/products/weiss-schwarz-vol-3-booster-box">Re:ZERO Vol.3 Booster Box</a><a class="btn-instore" href="/products/weiss-schwarz-vol-3-booster-box">In-store only · See outlets</a></div>')],
    ["The Hall of Heroes, another product", itemPage('<div class="productitem"><a href="/products/combat-patrol">Combat Patrol</a><span class="productitem__badge productitem__badge--in-store-only">Available In Store Only*</span></div>')],
    ["Total Cards, a closed dialog", itemPage('<div class="modal fade" id="invite"><p>This release is by invitation only.</p></div>')],
    ["From the Deep Games, a wish list named after the box's first address", itemPage('<div class="default-wishbutton-bloomburrow-play-booster-box-in-store-only"></div>')],
    ["Spell Roo, what is in the kit", itemPage("<p>The Prerelease Kit is everything you need to play in a Prerelease sealed event and get an early look at the set.</p>")],
    ["a promo and a returns rule", itemPage("<p>Comes with a promo only available in-store.</p><p>Retours en magasin seulement</p>")],
    ["Gator's Card Den, another game", itemPage("", '<div class="announcement-bar">Due to high demand, most English Pokemon sealed products are currently only available for purchase in-store.</div>')],
  ])
    assert.deepEqual(pageStockVerdict(html, ITEM, "US"), { ok: true }, who);
});

test("the same words about the item itself refuse it", () => {
  for (const [who, html] of [
    ["Eclipse Cards and Hobby", itemPage("<p>Purchase in-store only</p>", "", "")],
    ["Time Travelers", itemPage("<p>Available In Store Only</p>")],
    ["Mega Games Penrith", itemPage("<p>Please contact us for more information on this product. Only available in-store.</p>")],
    ["Remi Card Trader", itemPage("<span>En magasin seulement</span> <span>$47.95</span>")],
    ["Spell Roo", itemPage('<div class="pickup-modal"><p>In store only · Eastwood</p><p>Pickup only. This item is at our Eastwood store.</p></div>')],
    ["Wulf Gaming", '<main><h1>Bloomburrow Play Booster Box</h1><form class="wsc-form wsc-rise is-instore"><button>Available in store only</button></form></main>'],
    ["Guelph Dragon", itemPage("", "", '<button type="button" disabled>In-store only</button>')],
    ["Haunted Game Cafe", itemPage("<p>This item cannot be shipped. Please select In-Store Pickup at checkout.</p>")],
    ["Kollect Korner", "<main><p>This content is protected. Please log in with your customer account to continue.</p></main>"],
    ["Geekery", itemPage("<p>Availability by location</p><p>Warehouse - Shipping Only</p><p>Out of stock</p><p>Flagstaff - In Store Pickup Only</p><p>In stock</p>")],
  ]) {
    const v = pageStockVerdict(html, ITEM, "US");
    assert.equal(v.ok === false && !v.shopWide, true, who);
  }
});

test("an item sold out on its own page is not a price anyone can pay", () => {
  const soldOut = '<button type="submit" name="add" disabled>Sold out</button>';
  const country = (iso: string) => `<script>Shopify.country = "${iso}";</script>`;
  assert.deepEqual(pageStockVerdict(itemPage("", country("US"), soldOut), ITEM, "US"), { ok: false, reason: "sold out on its own page", shopWide: false });
  // A shop that sells only in Canada tells a visitor from the United States "Sold out" for everything.
  assert.deepEqual(pageStockVerdict(itemPage("", country("US"), soldOut), ITEM, "CA"), { ok: true });
  for (const [who, html, ok] of [
    ["Battle Bear", itemPage("", "", '<button type="submit" disabled>Ausverkauft</button>'), false],
    ["Gameology, sold out", itemPage("", "", '<button type="submit">Out of Stock - Notify Me</button>'), false],
    ["Versus Gamecenter, no order form at all", "<main><h1>MTG - Lorwyn Eclipsed Prerelease Pack</h1><p>Este produto encontra-se Temporariamente Esgotado</p></main>", false],
    ["Mana Vortex, WooCommerce", '<script type="application/ld+json">{"offers":{"availability":"https://schema.org/OutOfStock"}}</script><main><h1>Klingon Fury</h1></main>', false],
    ["1 Collectibles, every state in one button", itemPage("", "", '<button type="submit"><span>Add To Cart</span><span>Added</span><span>Sold Out</span><span>Pre-Order</span></button>'), true],
    ["Hobbyco, not yet ready", itemPage("", "", '<button type="submit" disabled>Add to Cart</button>'), true],
    ["another box is sold out", itemPage('<div><a href="/products/other-box">Other box</a><form action="/cart/add"><button type="submit" disabled>Sold out</button></form></div>'), true],
    ["another option is sold out", itemPage('<form action="/cart/add"><input type="hidden" name="id" value="12"><button type="submit" disabled>Sold out</button></form>'), true],
    ["Hoard It All, a theme that prints both", itemPage("<p>&#xE5CA; In Stock &#xE14B; SOLD OUT</p>", "", '<button type="submit"></button>'), true],
  ] as [string, string, boolean][])
    assert.equal(pageStockVerdict(html, ITEM, "").ok, ok, who);
});

test("the cheapest pages are opened until four pass, each shop as a shopper of its own country, and no more after a 429", async () => {
  const row = (groupKey: string, url: string, priceCents: number): ImportRow => ({ identity: { groupKey } as never, title: groupKey, url, priceCents, inStock: true, imageUrl: null });
  const shop = (key: string, market: string, country: string, platform: string, rows: ImportRow[]): StoreRead =>
    ({ store: { key, name: key, base: `https://${key}.example`, market, country, platform } as never, ok: true, error: null, rows, products: rows.length, rediscovered: false, ms: 0 });
  const counter = shop("counter", "US", "US", "shopify", [row("box", "https://counter.example/products/box?variant=11", 100)]);
  const next = shop("next", "US", "US", "shopify", [row("box", "https://next.example/products/box", 200)]);
  const closed = shop("closed", "US", "US", "shopify", [row("box", "https://closed.example/products/box", 300), row("pack", "https://closed.example/products/pack", 5)]);
  const pages: Record<string, string> = {
    "https://counter.example/products/box?variant=11&country=US": itemPage("<p>Available In Store Only</p>"),
    "https://next.example/products/box?country=US": itemPage(""),
    "https://closed.example/products/pack?country=US": itemPage("", "<header>We are currently doing in-store pickup only. We are not shipping any orders.</header>"),
  };
  const out = await verifyCheapestPages([counter, next, closed], async (u) => pages[u] ?? null, 60_000);
  assert.deepEqual([counter, next, closed].map((r) => r.rows.map((x) => x.inStock)), [[false], [true], [false, false]]);
  assert.deepEqual(out.closedShops, ["closed"]);
  assert.deepEqual(out.demoted.map((d) => d.store).sort(), ["closed", "counter"]);

  const reads = [
    shop("dear", "EU", "PL", "shopify", [row("box", "https://dear.example/products/box?variant=1", 200), row("bundle", "https://dear.example/products/bundle", 90)]),
    shop("woo", "EU", "FR", "woocommerce", [row("box", "https://woo.example/produit/box/", 100)]),
    shop("busy", "EU", "DE", "shopify", [row("box", "https://busy.example/products/box", 300), row("bundle", "https://busy.example/products/bundle", 50), row("deck", "https://busy.example/products/deck", 10)]),
  ];
  const asked: string[] = [];
  const again = await verifyCheapestPages(
    reads,
    async (u) => {
      asked.push(u);
      if (u.includes("busy.example")) throw new RateLimitedError("busy.example");
      return itemPage("");
    },
    60_000,
  );
  assert.deepEqual(asked.slice(0, 2).sort(), ["https://busy.example/products/bundle?country=DE", "https://woo.example/produit/box/"]);
  assert.deepEqual(asked.slice(2).sort(), ["https://dear.example/products/box?variant=1&country=DE", "https://dear.example/products/bundle?country=DE"]);
  assert.equal(again.checked, 4);

  // A shop that answers its feed and refuses every page: three are asked for, not all of them.
  const refuses = shop("refuses", "US", "US", "shopify", ["a", "b", "c", "d", "e"].map((k) => row(k, `https://refuses.example/products/${k}`, 100)));
  assert.equal((await verifyCheapestPages([refuses], async () => null, 60_000)).checked, 3);
  assert.equal(refuses.rows.every((x) => x.inStock), true);
});
