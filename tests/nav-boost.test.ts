import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boostTarget } from "../src/components/NavBoost";

const here = { origin: "https://mtgcompare.com", pathname: "/us/sealed", search: "" };

test("intent prefetch: only a same-site page this tab would open", () => {
  assert.equal(boostTarget({ href: "/us/sets" }, here), "/us/sets");
  assert.equal(boostTarget({ href: "https://mtgcompare.com/us/deals" }, here), "/us/deals");
  assert.equal(boostTarget({ href: "/us/sealed#top" }, here), null, "the same page");
  assert.equal(boostTarget({ href: "/go/abc?u=1" }, here), null, "a link out");
  assert.equal(boostTarget({ href: "/out/tcgplayer" }, here), null);
  assert.equal(boostTarget({ href: "/api/quick/x" }, here), null);
  assert.equal(boostTarget({ href: "https://www.ebay.com/sch" }, here), null, "another host");
  assert.equal(boostTarget({ href: "/us/sealed/x", target: "_blank" }, here), null);
  assert.equal(boostTarget({ href: "/us/sealed/x", rel: "sponsored nofollow" }, here), null);
  assert.equal(boostTarget({ href: "/feed.xml", download: true }, here), null);
});

test("NavBoost is mounted once and never prefetches what nobody is opening", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.equal(layout.split("<NavBoost").length - 1, 1);
  const src = readFileSync("src/components/NavBoost.tsx", "utf8");
  assert.doesNotMatch(src, /IntersectionObserver|requestIdleCallback/, "no viewport prefetch, no idle warm-up: every prefetch is a billed render");
  assert.match(src, /saveData/);
  assert.match(src, /PrefetchKind\.FULL/, "the click reuses the prefetch: one render for one click");
});
