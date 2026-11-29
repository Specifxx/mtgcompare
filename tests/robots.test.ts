import { test } from "node:test";
import assert from "node:assert/strict";
import robots, { CARD_PAGES, TRAINING_BOTS } from "../src/app/robots";

// 2026-11-29: AI training crawlers lose only the card pages; search engines and AI search/user agents keep them.
test("training crawlers are kept off /card-prices/<set>/<card>, and only there", () => {
  const rules = robots().rules as { userAgent: string | string[]; allow?: string | string[]; disallow?: string | string[] }[];
  const star = rules.find((r) => r.userAgent === "*")!;
  const training = rules.find((r) => Array.isArray(r.userAgent) && r.userAgent.includes("GPTBot"))!;
  assert.ok(training, "a group for the training crawlers");
  for (const b of ["GPTBot", "ClaudeBot", "Google-Extended"]) assert.ok(TRAINING_BOTS.includes(b), b);
  for (const b of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Googlebot", "Bingbot"]) {
    assert.ok(!rules.some((r) => (Array.isArray(r.userAgent) ? r.userAgent : [r.userAgent]).includes(b)), `${b} keeps the "*" rules`);
  }
  assert.ok(!([star.disallow].flat() as string[]).includes(CARD_PAGES), "search engines keep the card pages");
  // Their own group replaces "*", so it must repeat every "*" rule and add only the card pages.
  assert.deepEqual([training.allow].flat(), [star.allow].flat());
  assert.deepEqual([training.disallow].flat(), [...([star.disallow].flat() as string[]), CARD_PAGES]);
  assert.equal(CARD_PAGES, "/card-prices/*/*", "set pages (/card-prices/<set>) and the hub stay open");
});
