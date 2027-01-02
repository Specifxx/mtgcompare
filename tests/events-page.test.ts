// /events (owner, 2027-01-02): local events from shops' own tickets, and the big ones.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { groupEvents, isStale, majorsJsonLd, priceLabel, toIcs, upcomingMajors, type EventsFile } from "../src/lib/events/kit";
import { MAJOR_EVENTS } from "../src/content/major-events";

const shop = { name: "Trade Shop", base: "https://shop.example", market: "US", city: "Austin", province: "Texas", country: "US", currency: "USD", read: "2027-01-02" };
const ev = (d: string, k = "play") => ({ s: "a", d, t: "18:00", n: "Weekly Night", k, p: 10, open: true, h: "nexus" });
const file = (events: object[], updated = "2027-01-02T05:00:00Z") => ({ game: "magic", updated, shops: { a: shop }, events }) as unknown as EventsFile;

test("a weekly night is one row with its next days, and yesterday's is gone", () => {
  const g = groupEvents(file([ev("2027-01-01"), ev("2027-01-08"), ev("2027-01-15")]), "2027-01-02");
  assert.equal(g.length, 1);
  assert.equal(JSON.stringify(g).includes("2027-01-01"), false);
  assert.equal(JSON.stringify(g).includes("2027-01-15"), true);
});

test("a list nobody has refreshed for a week is not shown", () => {
  assert.equal(isStale(file([]), new Date("2027-01-05T00:00:00Z")), false);
  assert.equal(isStale(file([]), new Date("2027-01-10T00:00:00Z")), true);
});

test("prices stay in the shop's own currency", () => {
  assert.match(priceLabel({ p: 10, from: false }, "CAD"), /CA?\$?.*10/);
  assert.match(priceLabel({ p: 12.5, from: false }, "GBP"), /£12\.50/);
});

test("big events: real pages, in order, gone the day after, and structured data only for those", () => {
  for (const m of MAJOR_EVENTS) {
    assert.match(m.url, /^https:\/\//, m.name);
    assert.ok(m.start <= m.end && /^\d{4}-\d\d-\d\d$/.test(m.start), m.name);
  }
  const gone = { ...{ name: "x", city: "x", country: "US", url: "https://x.example", venue: "Hall 1" }, start: "2027-02-05", end: "2027-02-07" };
  assert.equal(upcomingMajors([gone], "2027-02-07").length, 1);
  assert.equal(upcomingMajors([gone], "2027-02-08").length, 0);
  assert.match(JSON.stringify(majorsJsonLd([gone], "Test")), /"Event"/);
});

test("a calendar file is valid and escapes what a shop typed", () => {
  const ics = toIcs({ uid: "x", title: "Nexus Night; 1v1, Best of 3", start: "2027-01-08", time: "18:00", place: "Austin", url: "https://shop.example" }, new Date("2027-01-02T00:00:00Z"));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /Nexus Night\\; 1v1\\, Best of 3/);
});

test("the page is in the menu, the sitemap and the daily run", () => {
  const src = (f: string) => fs.readFileSync(f, "utf8");
  assert.match(src("src/lib/nav.ts"), /href: "\/events"/);
  assert.match(src("src/lib/sitemap.ts"), /"\/events"/);
  assert.match(src(".github/workflows/sealed-import.yml"), /events-sync\.ts magic/);
});
