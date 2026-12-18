import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { refFromInviteUrl, validRef, withRef } from "../src/lib/member-ref";

test("the member's code comes from RiftCompare's invite link only when it looks like an account id", () => {
  assert.equal(refFromInviteUrl("https://tcgprices.app/giveaway?ref=cmabc12345xyz"), "cmabc12345xyz");
  assert.equal(refFromInviteUrl("https://tcgprices.app/giveaway"), null);
  assert.equal(refFromInviteUrl("https://tcgprices.app/giveaway?ref=<script>"), null);
  assert.equal(refFromInviteUrl(undefined), null);
  assert.equal(validRef("abc"), null);
});

test("a share link keeps its utm tags and gains ref only for a member", () => {
  const u = "https://tcgprices.app/card/x?utm_source=share&utm_medium=card";
  assert.equal(withRef(u, null), u);
  const r = new URL(withRef(u, "cmabc12345xyz"));
  assert.equal(r.searchParams.get("ref"), "cmabc12345xyz");
  assert.equal(r.searchParams.get("utm_source"), "share");
});

test("Share adds the code, arrival keeps it, the giveaway API caches it", () => {
  assert.match(readFileSync("src/components/ShareButton.tsx", "utf8"), /withRef\(shareUrl\(/);
  assert.match(readFileSync("src/components/ShareArrival.tsx", "utf8"), /FRIEND_REF_KEY/);
  assert.match(readFileSync("src/components/giveaway/GiveawayEnter.tsx", "utf8"), /rememberMyRef\(j\.inviteUrl, true\)/);
});
