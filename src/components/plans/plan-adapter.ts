"use client";

// How the plan page and the Gold tools reach THIS site's accounts and checkout. Every other file in components/plans is the same
// on every site; this one is the sister sites' (RiftCompare has its own): the shared Premium account, asked from the browser
// through lib/premium-member.ts. The visitor never leaves this site except for Stripe.
import { track as vercelTrack } from "@vercel/analytics";
import { useEffect, useState } from "react";
import { usePremium } from "@/components/premium/usePremium";
import {
  buyPassFor, changeMemberPlan, loadMemberPlan, loadWatches, openBilling as billingUrl, readStored, refreshPremium, startCheckout, switchToAnnual as moveToAnnual, trackPremium, upgradeToGold as moveToGold, writeStored, type Watch,
} from "@/lib/premium-member";
import { lockedFrom } from "@/lib/feature-lock";
import type { PlanLevel } from "@/lib/plans";

export interface PlanState {
  /** The browser has looked. */
  ready: boolean;
  signedIn: boolean;
  level: PlanLevel | null;
  /** False once the account has had its free days; left out while we do not know, which means offer them. */
  trial?: boolean;
}
export interface MemberInfo {
  level: PlanLevel;
  billing: "month" | "year" | null;
  /** Checkout would accept this account (a pass holder). */
  canCheckout: boolean;
  /** That checkout would start with the free days. */
  trial?: boolean;
  canUpgradeGold: boolean;
  canSwitchAnnual: boolean;
  canManage: boolean;
  /** Gold to Silver on the same subscription. */
  canGoSilver: boolean;
  /** Renewal is off, and can be turned back on here. */
  ending: boolean;
  canKeep: boolean;
  /** Paid up to (ISO). */
  until: string | null;
  source: "pass" | "lifetime" | "subscription" | null;
  who: string | null;
}
/** The member's own watches, nearest to their price first. */
export interface MyWatches {
  total: number;
  items: { key: string; name: string; href: string | null; price: string | null; note: string | null; hit: boolean }[];
}

export function usePlan(): PlanState {
  const v = usePremium();
  return { ready: v.status !== "loading", signedIn: v.status === "member" || v.status === "free", level: v.status === "member" ? (v.info.level ?? "silver") : null, trial: v.status === "free" ? v.info.trial : undefined };
}

/** The member's own plan, asked from the shared service once they are known to be one. */
export function useMemberInfo(given: MemberInfo | null | undefined): MemberInfo | null {
  const v = usePremium();
  const member = v.status === "member" ? v.info : null;
  const [mine, setMine] = useState<MemberInfo | null>(null);
  const token = member?.t;
  const source = member?.source ?? null;
  const level = member ? (member.level ?? "silver") : null;
  const until = member?.until ?? null;
  const who = member?.who || null;
  const trial = member?.trial === true;
  const known = !!given;
  useEffect(() => {
    if (known || !token || !level) return setMine(null);
    const base: MemberInfo = { level, billing: null, canCheckout: source === "pass", trial: source === "pass" && trial, canUpgradeGold: false, canSwitchAnnual: false, canManage: false, canGoSilver: false, ending: false, canKeep: false, until, source, who };
    setMine(base);
    if (source === "pass" || source === "lifetime") return;
    let live = true;
    void loadMemberPlan(token).then((p) => {
      if (live && p) setMine({ ...base, billing: p.plan === "annual" ? "year" : p.plan === "monthly" ? "month" : null, canUpgradeGold: p.canUpgradeGold, canSwitchAnnual: p.canSwitchAnnual, canManage: !!p.plan, canGoSilver: p.canGoSilver, ending: p.cancelling, canKeep: p.canKeep });
    });
    return () => {
      live = false;
    };
  }, [known, token, source, level, until, who, trial]);
  return given ?? mine;
}

const SYMBOL: Record<string, string> = { US: "US$", CA: "C$", AU: "A$", NZ: "NZ$", SG: "S$", UK: "£", EU: "€" };
const cash = (c: number, region: string) => `${SYMBOL[region.toUpperCase()] ?? ""}${(c / 100).toFixed(2)}`;
function watchRow(w: Watch) {
  const inStock = w.priceCents != null && w.priceCents > 0;
  const hit = inStock && (w.kind === "restock" || (!!w.targetCents && w.priceCents! <= w.targetCents));
  const gap = inStock && w.targetCents ? w.priceCents! / w.targetCents - 1 : Infinity;
  const note = !w.name ? "First check on the next update" : !inStock ? "Sold out" : hit ? (w.kind === "restock" ? "Back in stock" : "At your price") : w.targetCents ? `Your price ${cash(w.targetCents, w.region)}` : null;
  return { gap: hit ? -1 : gap, row: { key: w.id, name: w.name ?? "New watch", href: w.path?.startsWith("/") ? w.path.replace("{r}", w.region.toLowerCase()) : null, price: inStock ? cash(w.priceCents!, w.region) : null, note, hit } };
}
/** Null until the shared service has answered; an answer it could not give is an empty list only when it said so. */
export function useMyWatches(): MyWatches | null {
  const [mine, setMine] = useState<MyWatches | null>(null);
  useEffect(() => {
    const cur = readStored();
    if (!cur) return;
    let live = true;
    void loadWatches(cur.t).then((r) => {
      if (live && r.kind === "ok") setMine({ total: r.watches.length, items: r.watches.map(watchRow).sort((a, b) => a.gap - b.gap).map((x) => x.row) });
    });
    return () => {
      live = false;
    };
  }, []);
  return mine;
}
export function signOut(): void {
  writeStored(null);
  location.reload();
}

export const useCanBuy = (): boolean => true;

export function track(event: string, props: Record<string, string | number | boolean>): void {
  trackPremium(event, props);
}
/** A press on something that leads to the plans, with the surface it came from. */
export function planClick(surface: string): void {
  trackPremium("premium_nav_click", { surface });
  // Also in Vercel, which counts visitors who refused Google's cookies (2027-01-01): which Premium link people press.
  try {
    vercelTrack("premium_press", { surface });
  } catch {
    /* analytics is best-effort */
  }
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
  const back = `/premium?plan=${tier}&billing=${interval === "month" ? "monthly" : "yearly"}&go=1`;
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
/** Gold to Silver on the same subscription: the unused part comes off the next bill. */
export const downgradeToSilver = () => change((t) => changeMemberPlan(t, "downgrade-silver"));
/** Turn renewal back on. Nothing is charged now. */
export const keepPlan = () => change((t) => changeMemberPlan(t, "resume"));
export async function openBilling(): Promise<string | null> {
  const cur = readStored();
  return cur ? follow(await billingUrl(cur.t), "/premium") : signIn("/premium");
}
