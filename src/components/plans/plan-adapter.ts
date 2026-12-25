"use client";

// How the plan page and the Gold tools reach THIS site's accounts and checkout. Every other file in components/plans is the same
// on every site; this one is the sister sites' (RiftCompare has its own): the shared Premium account, asked from the browser
// through lib/premium-member.ts. The visitor never leaves this site except for Stripe.
import { useEffect, useState } from "react";
import { usePremium } from "@/components/premium/usePremium";
import {
  buyPassFor, loadMemberPlan, openBilling as billingUrl, readStored, refreshPremium, startCheckout, switchToAnnual as moveToAnnual, trackPremium, upgradeToGold as moveToGold,
} from "@/lib/premium-member";
import { lockedFrom } from "@/lib/feature-lock";
import type { PlanLevel } from "@/lib/plans";

export interface PlanState {
  /** The browser has looked. */
  ready: boolean;
  signedIn: boolean;
  level: PlanLevel | null;
}
export interface MemberInfo {
  level: PlanLevel;
  billing: "month" | "year" | null;
  /** Checkout would accept this account (a pass holder). */
  canCheckout: boolean;
  canUpgradeGold: boolean;
  canSwitchAnnual: boolean;
  canManage: boolean;
}

export function usePlan(): PlanState {
  const v = usePremium();
  return { ready: v.status !== "loading", signedIn: v.status === "member" || v.status === "free", level: v.status === "member" ? (v.info.level ?? "silver") : null };
}

/** The member's own plan, asked from the shared service once they are known to be one. */
export function useMemberInfo(given: MemberInfo | null | undefined): MemberInfo | null {
  const v = usePremium();
  const member = v.status === "member" ? v.info : null;
  const [mine, setMine] = useState<MemberInfo | null>(null);
  const token = member?.t;
  const source = member?.source ?? null;
  const level = member ? (member.level ?? "silver") : null;
  useEffect(() => {
    if (!token || !level) return setMine(null);
    const base: MemberInfo = { level, billing: null, canCheckout: source === "pass", canUpgradeGold: false, canSwitchAnnual: false, canManage: false };
    setMine(base);
    if (source === "pass" || source === "lifetime") return;
    let live = true;
    void loadMemberPlan(token).then((p) => {
      if (live && p) setMine({ ...base, billing: p.plan === "annual" ? "year" : p.plan === "monthly" ? "month" : null, canUpgradeGold: p.canUpgradeGold, canSwitchAnnual: p.canSwitchAnnual, canManage: !!p.plan });
    });
    return () => {
      live = false;
    };
  }, [token, source, level]);
  return given ?? mine;
}

export const useCanBuy = (): boolean => true;

export function track(event: string, props: Record<string, string | number | boolean>): void {
  trackPremium(event, props);
}
/** A press on something that leads to the plans, with the surface it came from. */
export function planClick(surface: string): void {
  trackPremium("premium_nav_click", { surface });
}

const signIn = (next: string): null => {
  location.href = `/account?next=${encodeURIComponent(next)}`;
  return null;
};
type Went = { url: string } | { message: string; signIn?: boolean };
function follow(r: Went, back: string): string | null {
  if ("url" in r) {
    location.href = r.url;
    return null;
  }
  return r.signIn ? signIn(back) : r.message;
}

async function checkout(tier: PlanLevel, interval: "month" | "year", store?: { storeName: string; storeUrl: string }): Promise<string | null> {
  const plan = interval === "year" ? "annual" : "monthly";
  const back = `/premium?plan=${tier}${interval === "month" ? "&billing=monthly" : ""}`;
  const cur = readStored();
  trackPremium("premium_trial_click", { plan, tier, signed_in: !!cur, feature: lockedFrom() });
  if (!cur) return signIn(back);
  const r = await startCheckout(cur.t, plan, tier, store);
  if ("url" in r) trackPremium("premium_checkout_open", { plan, tier, feature: lockedFrom() });
  return follow(r, back);
}

/** Opens Stripe for Silver or Gold. Returns an error to show, or null when the browser is on its way. */
export const startPlan = (tier: "silver" | "gold", interval: "month" | "year", _state: PlanState) => checkout(tier, interval);
export const startDiamond = (interval: "month" | "year", storeName: string, storeUrl: string, _state: PlanState) => checkout("diamond", interval, { storeName, storeUrl });

export async function buyPass(kind: string, _state: PlanState): Promise<string | null> {
  const cur = readStored();
  trackPremium("premium_pass_click", { pass: kind, signed_in: !!cur });
  if (!cur) return signIn("/premium?plan=passes");
  const r = await buyPassFor(cur.t, kind);
  if ("url" in r) trackPremium("premium_checkout_open", { plan: `pass-${kind}` });
  return follow(r, "/premium?plan=passes");
}

async function change(fn: (t: string) => Promise<{ ok: true } | { message: string }>): Promise<string | null> {
  const cur = readStored();
  if (!cur) return signIn("/premium");
  const r = await fn(cur.t);
  if ("message" in r) return r.message;
  await refreshPremium(true);
  location.reload();
  return null;
}
/** Silver to Gold on the same subscription. */
export const upgradeToGold = () => change(moveToGold);
export const switchToAnnual = () => change(moveToAnnual);
export async function openBilling(): Promise<string | null> {
  const cur = readStored();
  return cur ? follow(await billingUrl(cur.t), "/premium") : signIn("/premium");
}
