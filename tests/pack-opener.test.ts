import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { BOX_ODDS } from "../src/content/box-odds";
import { SET_BY_CODE } from "../src/lib/sets";
import { resolveSetBoxes } from "../src/lib/box-ev/load";
import { boxEv } from "../src/lib/box-ev/model";
import { packData } from "../src/lib/box-ev/opener";
import { boosterKind } from "../src/lib/box-ev/page-data";
import { packSource, viewSource, withEdits } from "../src/lib/box-ev/rip";
import { asBooster } from "../src/lib/box-ev/shared";
import { boxView } from "../src/lib/box-ev/view";
import { applied, change, copies, deal, editable, packValue, rng } from "../src/components/rip/kit";

// The pack opener and Edit values on the box-worth page: published odds, real cards, one set of numbers for both.

const each = (f: (code: string, slug: string, kind: "play" | "collector") => void) => {
  for (const o of BOX_ODDS) for (const kind of ["play", "collector"] as const) if (o[kind]) f(o.code, SET_BY_CODE.get(o.code)!.slug, kind);
};

test("only Play and Collector booster products lead to the opener", () => {
  assert.equal(boosterKind("Play Booster Box"), "play");
  assert.equal(boosterKind("Play Booster Pack"), "play");
  assert.equal(boosterKind("Collector Booster Box Case"), "collector");
  assert.equal(boosterKind("Bundle"), null);
  assert.equal(boosterKind("Draft Booster Box"), null);
});

test("the opener's average is the page's own, for every box we can value", () => {
  each((code, slug, kind) => {
    const d = packData(code, kind)!;
    const b = resolveSetBoxes(BOX_ODDS.find((o) => o.code === code)!)!.boxes[kind]!;
    const src = packSource(slug, d, null);
    const a = applied(src, null);
    assert.ok(Math.abs(packValue(src, a.slots, 100) * d.packs - boxEv(b, 100)) < 1, `${code} ${kind}`);
    assert.equal(src.slots.length, b.slots.reduce((t, s) => t + s.count, 0), "a card for every place in the pack");
    for (const s of src.slots) assert.ok(Math.abs(s.picks.reduce((t, p) => t + p.w, 0) - 1) < 0.006, `${code} ${kind} ${s.label}`);
    assert.ok(d.cards.every((c) => c[1] && c[2].includes("/")), "every card is named and has a page");
    assert.ok(gzipSync(JSON.stringify(d)).length < 40_000, "small enough to fetch");
  });
});

test("the calculator and the opener are one source, so one set of edits fits both", () => {
  each((code, slug, kind) => {
    const v = boxView(kind, resolveSetBoxes(BOX_ODDS.find((o) => o.code === code)!)!.boxes[kind]!);
    const calc = viewSource(slug, SET_BY_CODE.get(code)!.name, v, null);
    const open = packSource(slug, packData(code, kind)!, null);
    assert.equal(calc.src.id, open.id);
    assert.deepEqual(calc.src.slots, open.slots);
    assert.equal(withEdits(v, calc, null), v, "ours is untouched");
    const k = editable(open.slots)[0];
    assert.ok(k && !k.startsWith("-"), "a card we can't price is never one of the odds");
    let e = change(null, "odds", k, copies(open.slots)[k] * 2);
    e = change(e, "packs", "box", 10);
    const mine = withEdits(v, calc, e);
    assert.equal(mine.packs, 10);
    const a = applied(open, e);
    assert.ok(Math.abs(boxEv(asBooster(mine), 100) - packValue(open, a.slots, 100) * 10) < 1, `${code} ${kind}: the page follows the edit`);
  });
});

test("a dealt pack fills every place with a card", () => {
  const d = packData(BOX_ODDS[0].code, "play")!;
  const src = packSource("x", d, null);
  const pack = deal(src, src.slots, rng(5));
  assert.equal(pack.length, src.slots.length);
});

test("the cards are never in the page's HTML", () => {
  const page = readFileSync("src/app/[region]/box-value/[set]/page.tsx", "utf8");
  assert.doesNotMatch(page, /packData|packSource/);
  assert.match(readFileSync("src/components/box-worth/OpenPacks.tsx", "utf8"), /IntersectionObserver/);
});
