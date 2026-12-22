import { test } from "node:test";
import assert from "node:assert/strict";
import { nextClosedShops, policyPostsNothing, shopRefusal } from "../src/lib/page-stock-check";
import { closedHosts } from "../src/lib/closed-shops";
import { demoteListedShops, demoteShopsThatPostNothing, type ImportRow, type StoreRead } from "../src/lib/importer";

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
