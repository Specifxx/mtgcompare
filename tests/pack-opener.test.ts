import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOX_ODDS } from "../src/content/box-odds";
import { drawPack, type OpenerView } from "../src/lib/box-ev/draw";
import { openerKind, openerView } from "../src/lib/box-ev/opener";
import { rng } from "../src/lib/box-ev/model";
import { XP_TESTS } from "../src/lib/xp";

// The pack opener (test p1, 15-29 Dec 2026): published odds only, US$ market prices, names only where they matter.

test("only Play and Collector booster products open", () => {
  assert.equal(openerKind("Play Booster Box"), "play");
  assert.equal(openerKind("Play Booster Pack"), "play");
  assert.equal(openerKind("Collector Booster Box Case"), "collector");
  assert.equal(openerKind("Bundle"), null);
  assert.equal(openerKind("Commander Deck"), null);
  assert.equal(openerKind("Draft Booster Box"), null);
});

test("every set with odds gives a view whose slots never pass 100% and name only US$1+ cards and rares", () => {
  for (const o of BOX_ODDS) {
    for (const t of ["Play Booster Box", "Collector Booster Box"]) {
      const v = openerView(o.code, t);
      if (!v) continue; // that booster line has no published odds for this set
      assert.ok(v.avgPack > 0, `${o.code} ${t} average`);
      for (const s of v.slots) {
        const sum = s.outcomes.reduce((a, x) => a + x.p, 0);
        assert.ok(sum <= 1.005, `${o.code} ${t} slot sums to ${sum}`); // Wizards rounds each line
        for (const x of s.outcomes)
          for (const c of x.cards) {
            assert.ok(c.v > 0, "unpriced cards are left out");
            if (c.v >= 100) assert.ok(c.n, "every US$1+ card is named");
            if (!/rare|mythic/i.test(x.k)) assert.equal(c.n === "", c.v < 100, `${c.n} named iff US$1+ (or a rare)`);
          }
      }
      // the whole view stays small enough to fetch on a tap
      assert.ok(JSON.stringify(v).length < 80_000, `${o.code} ${t} payload`);
    }
  }
  assert.equal(openerView("zzz", "Play Booster Box"), null);
  assert.equal(openerView(BOX_ODDS[0].code, "Bundle"), null);
});

test("a drawn pack has one card per slot place, cheapest first, and the average converges on avgPack", () => {
  const v: OpenerView = {
    kind: "play",
    setName: "Toy",
    packs: 2,
    avgPack: 0,
    slots: [
      {
        count: 2,
        outcomes: [
          {
            p: 1,
            k: "Common",
            cards: [
              { n: "", v: 10 },
              { n: "", v: 30 },
            ],
          },
        ],
      },
      {
        count: 1,
        outcomes: [{ p: 0.5, k: "Rare", cards: [{ n: "Big", v: 1000, i: 5 }] }],
      }, // half the time: a card we can't price
    ],
  };
  const r = rng(7);
  let total = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const p = drawPack(v, r);
    assert.equal(p.length, 3);
    for (let j = 1; j < p.length; j++) assert.ok(p[j - 1].v <= p[j].v);
    total += p.reduce((a, c) => a + c.v, 0);
  }
  const mean = total / N; // 2 × 20 + 0.5 × 1000 = 540
  assert.ok(Math.abs(mean - 540) < 15, `mean ${mean}`);
});

test("p1 is a live-dated 50/50 holdout, wired on the product page and allowed through track()", () => {
  const p1 = XP_TESTS.find((t) => t.id === "p1");
  assert.ok(p1);
  assert.deepEqual(p1.arms, ["off", "on"]);
  assert.equal(p1.start, "2026-12-15T00:00:00Z");
  assert.ok(Date.parse(p1.end) - Date.parse(p1.start) <= 14 * 86400_000, "bold and short: 14 days at most");
  const page = readFileSync("src/app/[region]/p/[slug]/page.tsx", "utf8");
  assert.match(page, /<XpShow id="p1" arm="on">\s*<PackOpener/);
  assert.match(page, /<XpSeen id="p1" \/>/);
  assert.match(readFileSync("src/lib/track.ts", "utf8"), /"pack_open"/);
  const opener = readFileSync("src/components/box-worth/PackOpener.tsx", "utf8");
  assert.match(opener, /before fees/);
  assert.match(opener, /nothing to win/);
  assert.doesNotMatch(opener, /ebay/i, "never an eBay price");
});
