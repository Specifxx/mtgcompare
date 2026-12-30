"use client";

// How the day-of-Premium row reaches THIS site's accounts. DayBar.tsx is the same on every site; this file is the sister sites'
// (the site that keeps the accounts has its own): the shared account's token, kept in this browser (lib/premium-member.ts).
import { usePremium } from "@/components/premium/usePremium";
import { PREMIUM_SERVICE, readStored, refreshPremium, trackPremium } from "@/lib/premium-member";
import type { DayState } from "./DayBar";

export const SIGN_IN_HREF = "/account";
export const ACCOUNT_HREF = "/account#rewards";

/** Who is signed in here (undefined until known, null for nobody). */
export function useAccount(): string | null | undefined {
  const v = usePremium();
  return v.status === "loading" ? undefined : v.status === "out" ? null : v.info.who || "me";
}

export type LoyaltyAnswer = { state: DayState; note: string | null } | { state: null; error: string; signedOut: boolean };

export async function askLoyalty(body: { action?: "checkin" | "redeem"; reward?: string }): Promise<LoyaltyAnswer> {
  const token = readStored()?.t;
  if (!token) return { state: null, error: "Sign in first.", signedOut: true };
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/loyalty`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }), credentials: "omit" });
    const j = (await r.json().catch(() => ({}))) as DayState & { ok?: boolean; error?: string; note?: string | null };
    if (r.ok && j.ok) return { state: j, note: j.note ?? null };
    return { state: null, error: j.error ?? "That didn't work. Try again.", signedOut: r.status === 401 };
  } catch {
    return { state: null, error: "That didn't work. Try again.", signedOut: false };
  }
}

/** Premium has just come on: ask again now, not at the next hourly check. */
export async function afterClaim(): Promise<void> {
  await refreshPremium(true);
}

export function track(event: string, props: Record<string, string | number>): void {
  trackPremium(event, props);
}
