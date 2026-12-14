// The old mtgcompare.vercel.app alias answered 200 beside the canonical host and was listed by Google and AI answers
// (AEO test, 14 Dec 2026). It must 308 to the same path on mtgcompare.app, and only that exact host may match.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

test("mtgcompare.vercel.app 308s every path to mtgcompare.app; no other host matches", async () => {
  const cfg = require("../next.config.js") as { redirects: () => Promise<{ source: string; destination: string; permanent: boolean; has?: { type: string; value: string }[] }[]> };
  const rules = await cfg.redirects();
  const hostRules = rules.filter((r) => r.has?.some((h) => h.type === "host"));
  assert.equal(hostRules.length, 1);
  const [r] = hostRules;
  assert.equal(r.source, "/:path*");
  assert.deepEqual(r.has, [{ type: "host", value: "mtgcompare.vercel.app" }]);
  assert.equal(r.destination, "https://mtgcompare.app/:path*");
  assert.equal(r.permanent, true);
  assert.equal(rules[0], r, "first, before any path rule");
});
