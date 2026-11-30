// /out/link (src/app/out/link/route.ts, lib/affiliate.ts networkOutHref): no raw eBay, Amazon or Awin URL in a page, a person goes on tagged, a bot untagged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, HEAD } from "../src/app/out/link/route";
import { networkOutHref, unwrapOutLink } from "../src/lib/affiliate";

const TAGGED = "https://www.ebay.com.au/itm/123?mkevt=1&mkcid=1&mkrid=705-53470-19255-0&campid=5339155912&customid=mtg-au-product&toolid=10001";
const human = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1", "accept-language": "en-AU,en;q=0.9" };
const go = (u: string, headers: Record<string, string> = human, method = "GET") =>
  (method === "HEAD" ? HEAD : GET)(new Request(`https://mtgcompare.com/out/link?u=${encodeURIComponent(u)}`, { method, headers }));

test("networkOutHref wraps an eBay, Amazon or Awin URL and leaves everything else alone", () => {
  const w = networkOutHref(TAGGED);
  assert.ok(w.startsWith("/out/link?u="));
  assert.equal(unwrapOutLink(w), TAGGED);
  assert.ok(networkOutHref("https://www.amazon.com.au/s?k=x&tag=a-22").startsWith("/out/link?"));
  assert.ok(networkOutHref("https://www.awin1.com/cread.php?awinmid=1").startsWith("/out/link?"));
  for (const h of ["https://shop.example/p", "https://mtgcompare.com/out/tcgplayer?u=x", "/au/p/x", "#"]) assert.equal(networkOutHref(h), h);
});

test("a person is sent on with the tag", () => {
  const r = go(TAGGED);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), TAGGED);
  assert.match(r.headers.get("x-robots-tag") ?? "", /noindex/);
  assert.match(r.headers.get("cache-control") ?? "", /no-store/);
});

test("a bot, a HEAD probe or a request with no Accept-Language goes on untagged", () => {
  for (const [headers, method] of [
    [{ ...human, "user-agent": "Googlebot/2.1" }, "GET"],
    [{ "accept-language": "en" }, "GET"],
    [{ "user-agent": human["user-agent"] }, "GET"],
    [human, "HEAD"],
  ] as const) {
    const loc = go(TAGGED, headers, method).headers.get("location") ?? "";
    assert.match(loc, /^https:\/\/www\.ebay\.com\.au\/itm\/123/);
    assert.doesNotMatch(loc, /campid|customid|mkevt/);
  }
});

test("not an open redirect: another host, http or junk goes home", () => {
  for (const u of ["https://evil.example/?x=ebay.com", "http://www.ebay.com/itm/1", "javascript:1", "", "https://ebay.com.evil.example/"]) {
    assert.equal(go(u).headers.get("location"), "/");
  }
});
