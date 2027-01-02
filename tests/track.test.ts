import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Owner, 2026-10-25: Vercel Web Analytics shows page views and buy clicks, nothing else; 2026-11-02 the share pair joined
// (word of mouth, counted in RiftCompare's growth report).
// 2026-11-14: the three sign-up events (written on 2026-11-12, dropped until now) and the A/B tests' eight (lib/ab.ts).
test("only the listed events reach Vercel Analytics; every other event name is dropped", () => {
  const src = readFileSync(new URL("../src/lib/track.ts", import.meta.url), "utf8");
  const list = /new Set\(\[([^\]]*\[[^\]]*\][^\]]*)\]\)/.exec(src)?.[1] ?? "";
  assert.deepEqual(
    [...list.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]),
    ["app_store_click", "xp", "return_visit", "buy_click", "bubble", "welcome", "looked", "bx", "ad_seen", "buy_tier", "cross_site_click", "mascot", "ebay_pop", "search_zero", "share", "share_visit", "share_unlock", "pulse", "alert_open", "alert_created", "weekly_signup", "after_buy_alert", "giveaway_watch", "since_visit", "push_optin", "push_optout", "restock_signup", "nudge_eligible", "nudge_shown", "nudge_click", "bar_test", "qv_hero", "pack_open", "takeover", "popup_ab", "sell_calc", "insights", "hot_nudge", "ab_seen", "ab_paid", "ab_tcg", "ab_ebay", "ab_amazon", "ab_store", "ab_mini_tcg", "ab_mini_ebay"],
  );
  assert.match(src, /if \(!SENT\.has\(name\)\) return;/);
});
