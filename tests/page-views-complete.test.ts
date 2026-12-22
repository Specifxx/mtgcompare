import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripQuery } from "../src/components/VercelPageViews";

// Every person's page view reaches Vercel Web Analytics (2026-12-22). From 20 to 22 December only 1 visitor in 3 was counted, and the
// dashboard's Visitors fell from 897 to 234 overnight with nobody gone. A cost cut must never make people disappear from the count.

type Sent = Parameters<typeof stripQuery>[0];
const view = (url: string) => ({ type: "pageview", url }) as Sent;

/** A browser as the page sees it: its user agent, and what the sampled days left behind in its storage. */
function inBrowser<T>(ua: string, stored: Record<string, string>, run: () => T): T {
  const before = { navigator: Object.getOwnPropertyDescriptor(globalThis, "navigator"), window: Object.getOwnPropertyDescriptor(globalThis, "window") };
  const random = Math.random;
  const localStorage = { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => void (stored[k] = v) };
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua, webdriver: false }, configurable: true });
  Object.defineProperty(globalThis, "window", { value: { localStorage }, configurable: true });
  Math.random = () => 0.99; // the draw that a 1-in-3 sample throws away
  try {
    return run();
  } finally {
    Math.random = random;
    for (const [k, d] of Object.entries(before)) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete (globalThis as Record<string, unknown>)[k];
    }
  }
}

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

test("every page view of every person is sent, also for a visitor the sampled days had left out", () => {
  const LEFT_BEHIND: Record<string, string>[] = [{}, { "pv-sample3": "0" }, { "pv-sample3": "1" }];
  for (const ua of [IPHONE, WINDOWS])
    for (const stored of LEFT_BEHIND)
      inBrowser(ua, { ...stored }, () => {
        for (const path of ["/", "/us", "/us/p/star-trek-play-booster-box", "/au/deals"])
          assert.ok(stripQuery(view(`https://mtgcompare.app${path}`)), `${path} was not counted`);
      });
});

test("what a visitor typed is still never sent, and a campaign tag still is", () => {
  inBrowser(IPHONE, {}, () => {
    assert.equal(stripQuery(view("https://mtgcompare.app/au/sealed?q=my+search"))?.url, "https://mtgcompare.app/au/sealed");
    assert.equal(stripQuery(view("https://mtgcompare.app/us?utm_source=chatgpt.com&q=x"))?.url, "https://mtgcompare.app/us?utm_source=chatgpt.com");
  });
});

test("a scripted browser is still not counted", () => {
  inBrowser("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36", {}, () => {
    assert.equal(stripQuery(view("https://mtgcompare.app/us")), null);
  });
});

test("no draw decides who is counted", () => {
  assert.doesNotMatch(readFileSync("src/components/VercelPageViews.tsx", "utf8"), /Math\.random|pv-sample/);
});
