import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { directReferralUrl } from "../src/lib/awin";
import { activeStoreOffer, STORE_OFFERS, type StoreOffer } from "../src/lib/store-offers";

const SAMPLE: StoreOffer[] = [
  {
    id: "sample", market: "CA", label: "20% off", title: "20% off at Shop", ends: "26 Dec",
    from: "2026-12-26T00:00:00-05:00", to: "2026-12-27T00:00:00-05:00",
    shops: [{ name: "Shop", short: "Shop", url: "https://shop.example/" }],
  },
];

test("an offer shows only in its market and only between its two times, on the store's own clock", () => {
  const at = (iso: string, market = "CA") => activeStoreOffer(market, Date.parse(iso), SAMPLE)?.id ?? null;
  assert.equal(at("2026-12-26T04:59:59Z"), null);
  assert.equal(at("2026-12-26T05:00:00Z"), "sample");
  assert.equal(at("2026-12-27T04:59:59Z"), "sample");
  assert.equal(at("2026-12-27T05:00:00Z"), null);
  assert.equal(at("2026-12-26T12:00:00Z", "ca"), "sample");
  assert.equal(at("2026-12-26T12:00:00Z", "US"), null);
});

test("every offer has an end, a time zone and links that carry our referral", () => {
  for (const o of STORE_OFFERS) {
    assert.ok(Date.parse(o.from) < Date.parse(o.to), o.id);
    for (const t of [o.from, o.to]) assert.match(t, /T\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/, o.id);
    assert.ok(o.ends && o.shops.length > 0, o.id);
    for (const s of o.shops) assert.ok(directReferralUrl(s.url), `${s.name} has no referral`);
  }
});

test("only the bar reads the offers: never a price, a rank, an alert or a feed", () => {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f)) files.push(p);
    }
  };
  walk("src");
  const readers = files.filter((f) => /from "@\/lib\/store-offers"/.test(readFileSync(f, "utf8"))).map((f) => f.replace(/\\/g, "/"));
  assert.deepEqual(readers, ["src/components/StoreOfferBar.tsx"]);
});
