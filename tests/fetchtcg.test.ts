import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fetchAffiliateUrl, PLACEMENTS } from "../src/lib/affiliate";
import { numKey, normName, pickCondition, pickGame, rowsFrom, type FetchLiveCard } from "../src/lib/fetchtcg";

const card = (o: Partial<FetchLiveCard>): FetchLiveCard => ({ s: "Dominaria", no: "201", n: "Jhoira, Weatherlight Captain", f: "Normal", c: "Near Mint", p: 265, u: "https://www.fetchtcg.com/marketplace/listings/1", ...o });

test("Fetch's Magic game is found by our set names, and only when most of its listings are ours", () => {
  const ours = new Set(["Dominaria", "Double Masters"].map(normName));
  const many = (gameId: string, set: string, n: number) => Array.from({ length: n }, () => ({ gameId, set }));
  assert.equal(pickGame([...many("mtg", "Dominaria", 30), ...many("mtg", "Unknown", 10), ...many("ope", "Romance Dawn", 500)], ours), "mtg");
  assert.equal(pickGame([...many("x", "Dominaria", 25), ...many("x", "Other", 60)], ours), null, "half or more must be ours");
  assert.equal(pickGame(many("mtg", "Dominaria", 5), ours), null, "too few to tell");
});

test("a row needs the same set, number and full name; one wrong name on the number means no row", () => {
  assert.equal(numKey("0201"), "201");
  assert.equal(numKey("201/269"), "201");
  const rows = rowsFrom([card({}), card({ p: 300 }), card({ f: "Foil", p: 900 })], "Jhoira, Weatherlight Captain");
  assert.deepEqual(rows.map((r) => [r.finish, r.priceCents]), [["Normal", 265], ["Foil", 900]]);
  assert.deepEqual(rowsFrom([card({}), card({ n: "Other Card" })], "Jhoira, Weatherlight Captain"), []);
  assert.deepEqual(rowsFrom([card({ n: "Jhoira, Weatherlight Captain (Borderless)" })], "Jhoira, Weatherlight Captain"), []);
});

test("graded and damaged copies are never the price", () => {
  assert.deepEqual(pickCondition([{ condition: "PSA 10", price: 5 }, { condition: "Damaged", price: 1 }, { condition: "Lightly Played", price: 3 }]), { condition: "Lightly Played", price: 3 });
  assert.equal(pickCondition([{ condition: "PSA 10", price: 5 }]), null);
});

test("Fetch links carry our referral code and site tag; other hosts are left alone", () => {
  const u = new URL(fetchAffiliateUrl("https://www.fetchtcg.com/marketplace/listings/1", "mtg-au-card-fetch"));
  assert.equal(u.searchParams.get("invitedBy"), "BCOMPARE");
  assert.equal(u.searchParams.get("utm_source"), "mtgcompare.app");
  assert.equal(u.searchParams.get("utm_campaign"), "mtg-au-card-fetch");
  assert.equal(fetchAffiliateUrl("https://evil.example/x"), "https://evil.example/x");
  assert.ok((PLACEMENTS as readonly string[]).includes("card-fetch"));
});

test("the feed is never committed and is fetched in every build; the row is AU/NZ only, Ad-tagged, after TCGplayer", () => {
  assert.match(fs.readFileSync(".gitignore", "utf8"), /^data\/fetch-live\/$/m);
  assert.match(JSON.parse(fs.readFileSync("package.json", "utf8")).scripts.build, /\(tsx scripts\/fetch-fetchtcg\.ts \|\| true\)/);
  assert.match(fs.readFileSync("next.config.js", "utf8"), /"\.\/data\/fetch-live\/\*\.json"/);
  const page = fs.readFileSync("src/app/(site)/card-prices/[set]/[card]/page.tsx", "utf8");
  assert.ok(page.indexOf("<FetchCardRow") > page.indexOf("<AuDirectRow"), "Fetch sits under TCGplayer");
  assert.ok(page.indexOf("<FetchCardRow") > page.indexOf("data-graded-row"), "and last in the list (owner, 2027-01-02: not a priority row)");
  const row = fs.readFileSync("src/components/FetchCardRow.tsx", "utf8");
  assert.match(row, /r === "au" \? au : r === "nz" \? nz : null/);
  assert.match(row, />Ad</);
  assert.doesNotMatch(row.replace(/\/\*[\s\S]*?\*\//g, ""), />[^<]*(cheapest|Best price)[^<]*</i);
});
