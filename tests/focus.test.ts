// The low-traction cull (lib/focus.ts, owner 2026-11-07): what reaches data/public/, and where a culled URL goes.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readCulled } from "../src/lib/culled";
import { demandSlugs, focusCatalog, mergedPages, movedAway, type ProductPage } from "../src/lib/focus";
import { SETS } from "../src/lib/sets";

const now = new Date();
const today = now.toISOString().slice(0, 10);
const UPCOMING = SETS.find((s) => s.releaseDate > today)?.code ?? null;
const RECENT = SETS.find((s) => s.releaseDate <= today && Date.parse(today) - Date.parse(s.releaseDate) < 60 * 86_400_000)?.code ?? null;
const P = (id: string, productType: string, setCode: string | null = null) => ({ id, slug: id, productType, setCode });
const O = (productId: string, store: string, market: string, inStock = true) => ({ productId, store, market, inStock });

test("Secret Lairs, precons and other multi-set products need two in-stock sources in one market", () => {
  const products = [P("tin-two", "Secret Lair Drop"), P("tin-split", "Secret Lair Drop"), P("tin-one", "Secret Lair Drop"), P("deck-none", "Deck")];
  const offers = [O("tin-two", "a", "AU"), O("tin-two", "b", "AU"), O("tin-split", "a", "AU"), O("tin-split", "b", "US"), O("tin-one", "a", "AU")];
  const { keep, culled } = focusCatalog(products, offers, new Set(), now);
  assert.deepEqual([...keep], ["tin-two"]);
  assert.deepEqual(culled, { "tin-split": "secret-lair", "tin-one": "secret-lair", "deck-none": "decks" });
});

test("core products stay with any listing, even sold out; nothing listed at all is culled", () => {
  const products = [P("box-sold-out", "Play Booster Box"), P("box-never", "Play Booster Box")];
  const { keep } = focusCatalog(products, [O("box-sold-out", "a", "US", false)], new Set(), now);
  assert.deepEqual([...keep], ["box-sold-out"]);
});

test("search demand and new or upcoming sets override the rule", () => {
  const products = [P("searched-tin", "Secret Lair Drop"), P("new-blister", "Scene Box", RECENT), P("future-deck", "Deck", UPCOMING)];
  const { keep } = focusCatalog(products, [], new Set(["searched-tin"]), now);
  assert.deepEqual([...keep].sort(), ["future-deck", "new-blister", "searched-tin"]);
});

test("a product its maker cancelled has no page, though its set is new, people search it and shops still list it", () => {
  const products = [
    { ...P("star-trek-beginner-box", "Starter Kit", RECENT), groupKey: "starter|trk|beginner" },
    { ...P("another-kit", "Starter Kit", RECENT), groupKey: "starter|fdn|beginner" },
  ];
  const offers = products.flatMap((p) => [O(p.id, "a", "US"), O(p.id, "b", "US")]);
  const { keep, culled } = focusCatalog(products, offers, new Set(["star-trek-beginner-box"]), now);
  assert.deepEqual([...keep], ["another-kit"]);
  assert.deepEqual(culled, { "star-trek-beginner-box": "starter-kits" }, "its address goes to the Starter Kits and Beginner Boxes");
});

test("demand is a click or ten impressions on a product page in any region", () => {
  const s = demandSlugs({ "/au/p/a": [1, 1, 5], "/us/p/b": [0, 10, 9], "/uk/p/c": [0, 9, 9], "/au/type/decks": [9, 99, 1] });
  assert.deepEqual([...s].sort(), ["a", "b"]);
});

test("the exporter applies it and the product page 301s a culled slug", () => {
  const ex = fs.readFileSync("scripts/export-public-data.ts", "utf8");
  assert.match(ex, /focusCatalog\(/);
  assert.match(ex, /CULLED_FILE = "culled\.json"/);
  // The pages of the last snapshot and its culled.json are read before either is written over, and what people search an old address
  // for counts for the page it leads to before the cull is decided.
  const order = ["products: readListed(dir), culled: readCulled(dir)", "if (demand.has(slug)) demand.add(to)", "focusCatalog(tables.Product", "movedAway(pages, keep", "files.set(CULLED_FILE"];
  assert.deepEqual(order.map((x) => ex.indexOf(x)), order.map((x) => ex.indexOf(x)).sort((a, b) => a - b));
  assert.ok(order.every((x) => ex.includes(x)));
  const page = fs.readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.match(page, /culledTarget\(slug, r\.region\)/);
  assert.match(page, /permanentRedirect\(to\)/);
});

test("culled.json: a culled product's type page, a page that joined another product's, and an address never seen", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "culled-"));
  const was = process.env.PUBLIC_DATA_DIR;
  process.env.PUBLIC_DATA_DIR = dir;
  try {
    const entries = { "one-shop-drop": "secret-lair", "odd-thing": "", "vault-33-wpn": "p:beyond-vault-33:id1", "vault-33-older": "p:beyond-vault-33" };
    fs.writeFileSync(path.join(dir, "culled.json"), JSON.stringify(entries));
    const { culledTarget, mergedTarget } = await import("../src/lib/culled");
    assert.deepEqual(readCulled(dir), entries);
    assert.equal(culledTarget("one-shop-drop", "uk"), "/uk/type/secret-lair");
    assert.equal(culledTarget("odd-thing", "uk"), "/uk");
    assert.equal(culledTarget("vault-33-wpn", "uk"), null);
    assert.equal(culledTarget("never-seen", "uk"), null);
    assert.equal(culledTarget("constructor", "uk"), null);
    assert.equal(mergedTarget("vault-33-wpn"), "beyond-vault-33");
    assert.equal(mergedTarget("vault-33-older"), "beyond-vault-33");
    assert.equal(mergedTarget("one-shop-drop"), null);
    assert.equal(mergedTarget("never-seen"), null);
  } finally {
    if (was === undefined) delete process.env.PUBLIC_DATA_DIR;
    else process.env.PUBLIC_DATA_DIR = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(readCulled(path.join(dir, "gone")), {});
});

test("a page that ended goes to the page its product has now", () => {
  const products: ProductPage[] = [
    { id: "a", slug: "beyond-vault-33", groupKey: "secret-lair|-|33-nonfoil-vault", name: "Secret Lair Drop: Secret Lair x Fallout: Beyond Vault 33 - Non-Foil Edition" },
    { id: "b", slug: "limit-break", groupKey: "commander-deck|fin|break-limit", name: "Final Fantasy Commander Deck - Limit Break" },
    { id: "c", slug: "limit-break-game-edition", groupKey: "commander-deck|fin|break-game-limit", name: "FINAL FANTASY Commander Deck - FINAL FANTASY VII Limit Break (Game Edition)" },
  ];
  const listed: ProductPage[] = [
    ...products,
    { id: "d", slug: "vault-33-wpn", groupKey: "secret-lair|-|33-exclusive-fallout-nonfoil-vault-wpn", name: "Secret Lair x Fallout®: Beyond Vault 33 (Non-Foil) [WPN Store Exclusive]" },
    { id: "e", slug: "vii-limit-break", groupKey: "commander-deck|fin|break-limit-vii", name: "FINAL FANTASY Commander Deck - FINAL FANTASY VII Limit Break" },
    // The key it had is a product's still, under another address: the words of its name don't matter.
    { id: "f", slug: "ff7-deck", groupKey: "commander-deck|fin|break-limit", name: "FF7 Deck" },
    // No product of ours: a store may list it again tomorrow.
    { id: "g", slug: "commander-collection-green", groupKey: "collection|-|collection-green", name: "Commander Collection: Green" },
  ];
  assert.deepEqual(Object.fromEntries(mergedPages(products, { products: listed, culled: {} })), {
    "vault-33-wpn": { to: "beyond-vault-33", id: "d" },
    "vii-limit-break": { to: "limit-break", id: "e" },
    "ff7-deck": { to: "limit-break", id: "f" },
  });
});

// 2026-12-24: a rule that moves a listing to another set moves the page it had there too.
test("the Draft Night page of the set that never had one leads to the right set's", () => {
  const now: ProductPage = { id: "n", slug: "secrets-of-strixhaven-draft-night", groupKey: "sos|draft-night", name: "Secrets of Strixhaven Draft Night" };
  const old: ProductPage = { id: "o", slug: "strixhaven-school-of-mages-draft-night", groupKey: "stx|draft-night", name: "Strixhaven: School of Mages Draft Night" };
  assert.deepEqual(Object.fromEntries(mergedPages([now], { products: [old], culled: {} })), { [old.slug]: { to: now.slug, id: "o" } });
  assert.deepEqual(Object.fromEntries(movedAway([now, old], new Set(["n"]))), { [old.slug]: { to: now.slug, id: "o" } });
});

// 2026-12-22: the old address of 20 pages like these led to the list of every Commander deck or drop until their last old row was gone.
test("a page left out while its listings are on another product's page leads there, and its alerts with it", () => {
  const products: ProductPage[] = [
    { id: "a", slug: "fallout-science-commander-deck", groupKey: "commander-deck|pip|science", name: "Fallout - Science! Commander Deck" },
    { id: "b", slug: "fallout-out-of-the-vault-science-commander-deck", groupKey: "commander-deck|pip|out-science-vault", name: "Fallout: Out of the Vault - Science! Commander Deck" },
    { id: "c", slug: "commander-collection-green", groupKey: "collection|-|collection-green", name: "Commander Collection: Green" },
  ];
  // c is left out for want of stores: its own product still, so it keeps the list of its type.
  assert.deepEqual(Object.fromEntries(movedAway(products, new Set(["a"]))), { "fallout-out-of-the-vault-science-commander-deck": { to: "fallout-science-commander-deck", id: "b" } });
  assert.equal(movedAway(products, new Set(["a", "b", "c"])).size, 0, "a page that is listed is never sent anywhere");
  assert.equal(movedAway(products, new Set(["c"])).size, 0, "nor to a page that is not listed itself");
});

test("an address that ended stays with its product for good, also when that one joins another", () => {
  const vault: ProductPage = { id: "v2", slug: "beyond-vault-33-2", groupKey: "secret-lair|-|33-nonfoil-vault", name: "Secret Lair x Fallout: Beyond Vault 33" };
  const old: ProductPage = { id: "vo", slug: "beyond-vault-33-old", groupKey: "secret-lair|-|33-fallout-nonfoil-vault", name: "Secret Lair Drop: Secret Lair x Fallout: Beyond Vault 33 - Non-Foil Edition" };
  const culled = {
    // Left out for want of shops, and still in the database: a type page, as ever.
    "beyond-vault-33-2": "secret-lair",
    // Left out and then deleted, so only the words of its address say what it was.
    "secret-lair-x-fallout-beyond-vault-33-non-foil-wpn-store-exclusive": "secret-lair",
    "a-drop-nobody-knows": "secret-lair",
    // Moved on earlier days: once to a page that is still there, once to one that has moved since.
    "vault-first": "p:beyond-vault-33-2:v0",
    "vault-second": "p:beyond-vault-33-old:v1",
    "vault-by-words": "p:beyond-vault-33-old",
    // To a product that is gone altogether: kept, for the day it comes back.
    "green-first": "p:green-gone:g0",
  };
  assert.deepEqual(Object.fromEntries(mergedPages([vault], { products: [old], culled })), {
    "beyond-vault-33-old": { to: "beyond-vault-33-2", id: "vo" },
    "secret-lair-x-fallout-beyond-vault-33-non-foil-wpn-store-exclusive": { to: "beyond-vault-33-2" },
    "vault-first": { to: "beyond-vault-33-2", id: "v0" },
    "vault-second": { to: "beyond-vault-33-2", id: "v1" },
    "vault-by-words": { to: "beyond-vault-33-2" },
    "green-first": { to: "green-gone", id: "g0" },
  });
});
