// Whether this browser is signed in, for one mark on a buy click (owner, 2027-01-01: "Go with all of this", the members plan): yes or no,
// never who. Reads the stored token's presence only; the key is lib/premium-member.ts PREMIUM_STORE_KEY (pinned by tests/member-plan.test.ts),
// written out here so a buy link does not pull the whole account module in.
export const ACCOUNT_KEY = "mtg_premium_v1";

export function hasAccount(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null") as { t?: unknown } | null;
    return typeof v?.t === "string" && v.t !== "";
  } catch {
    return false;
  }
}

/** The event beside each buy click. Its own event, because Vercel's Pro plan keeps two properties on each. */
export const memberClick = (placement: string, signedIn = hasAccount()): ["buy_member", { k: "member" | "visitor"; placement: string }] => [
  "buy_member",
  { k: signedIn ? "member" : "visitor", placement: placement.slice(0, 255) },
];
