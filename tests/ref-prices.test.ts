import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cardmarketIds, cardmarketUrl, ckRetail, cmTrend, money, plausibleRef, refFresh, type Printing } from "../src/lib/ref-prices";
import type { CkRow } from "../src/lib/buylist";

const p = (o: Partial<Printing>): Printing => ({ t: 1, m: 10, f: [true, true], en: true, ...o });
const row = (o: Partial<CkRow>): CkRow =>
  ({ id: 1, name: "Mantis Engine", edition: "Urza's Destiny", variation: "", is_foil: "false", price_buy: "0", qty_buying: 0, scryfall_id: "a", price_retail: "0.35", qty_retail: 8, url: "mtg/urzas-destiny/mantis-engine", ...o }) as CkRow;
const map = new Map([["a", p({})], ["b", p({ t: 2, f: [true, false] })]]);

test("each figure names its own currency and nothing converts", () => {
  assert.equal(money(123450, "USD"), "US$1,234.50");
  assert.equal(money(13, "EUR"), "€0.13");
  const src = fs.readFileSync("src/lib/ref-prices.ts", "utf8") + fs.readFileSync("src/components/RefPrices.tsx", "utf8");
  assert.doesNotMatch(src, /\bfx\b|rate\s*\*/);
});

test("Card Kingdom: by Scryfall id, in stock, in a finish the printing has", () => {
  assert.deepEqual(ckRetail(row({}), map), { t: 1, f: 0, cents: 35, path: "mtg/urzas-destiny/mantis-engine" });
  assert.equal(ckRetail(row({ is_foil: "true" }), map)?.f, 1);
  assert.equal(ckRetail(row({ qty_retail: 0 }), map), null, "sold out");
  assert.equal(ckRetail(row({ scryfall_id: "zz" }), map), null, "unknown printing");
  assert.equal(ckRetail(row({ scryfall_id: "b", is_foil: "true" }), map), null, "never printed in foil");
  assert.equal(ckRetail(row({ url: "https://elsewhere.example/x" }), map), null, "only its own pages");
});

test("Cardmarket: English printings; one TCGplayer id with two Cardmarket products gives none", () => {
  const ids = cardmarketIds([p({}), p({ t: 2, m: 20 }), p({ t: 2, m: 21 }), p({ t: 3, m: 30, en: false }), p({ t: 4, m: null })]);
  assert.deepEqual([...ids.keys()], [1]);
});

test("Cardmarket: the trend price, only in finishes the card has, and 0 means none", () => {
  assert.deepEqual(cmTrend({ idProduct: 1, trend: 0.13, "trend-foil": 1.2 }, [true, true]), [13, 120]);
  assert.deepEqual(cmTrend({ idProduct: 1, trend: 0.13, "trend-foil": 1.2 }, [true, false]), [13, null]);
  assert.deepEqual(cmTrend({ idProduct: 1, trend: 0, "trend-foil": null }, [true, true]), [null, null]);
  assert.equal(cardmarketUrl(5), "https://www.cardmarket.com/en/Magic/Products?idProduct=5");
});

test("a figure tenfold off TCGplayer's is refused, cheap cards excepted; a stale read is not shown", () => {
  assert.equal(plausibleRef(100, 5000), false);
  assert.equal(plausibleRef(4000, 5000), true);
  assert.equal(plausibleRef(35, 2), true);
  assert.equal(plausibleRef(500, null), true);
  const now = Date.parse("2026-12-25T12:00:00Z");
  assert.equal(refFresh("2026-12-23T12:00:00Z", now), true);
  assert.equal(refFresh("2026-12-21T12:00:00Z", now), false);
  assert.equal(refFresh("", now), false);
});

test("the card page draws the table, tags only TCGplayer, and the files ship with the function", () => {
  const page = fs.readFileSync("src/app/(site)/card-prices/[set]/[card]/page.tsx", "utf8");
  assert.match(page, /<RefPrices /);
  assert.ok(page.indexOf("<RefPrices ") < page.indexOf('placement="card-ebay"'), "above the buy rows, as the old table was");
  assert.match(fs.readFileSync("next.config.js", "utf8"), /data\/ref-prices/);
  assert.match(fs.readFileSync(".github/workflows/card-prices.yml", "utf8"), /git add -A .*data\/ref-prices/);
});
