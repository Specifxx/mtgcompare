// MTG COMPARE ACCOUNTS AND PREMIUM (2026-11-18, ported from MTG Compare) (owner, 2026-11-10): a RiftCompare Premium account works here. This site has no accounts, no Stripe and no
// database, so it holds ONE thing for a member: a token RiftCompare signed for this site, kept in this browser (localStorage) and
// sent to RiftCompare's /api/sister-premium/* to ask what it is worth. RiftCompare re-reads the account on every call, so a lapsed
// membership stops working at the next check and nothing about it is copied here. DECISIONS.md, 2026-11-10.
//
// Since the owner's 2026-11-10 follow-up ("sign in via MTG Compare, never on the RiftCompare website") the visitor never leaves this site to
// sign in or pay: /account offers "Continue with Google" (Google Identity Services; Google's ID token goes to RiftCompare's API, which
// checks it against this site's public client id) or an emailed link (/account/verify#c=…). Either way RiftCompare's API answers with
// the token, kept in this browser. Checkout and billing open Stripe straight from here. Browser-only: no page here reads a cookie,
// header or the session.
import type { PlanLevel } from "./plans";
import { popupUpsellFunnel } from "./popup-upsell";
import { track as vercelTrack } from "@vercel/analytics";

export const PREMIUM_SERVICE = "https://riftcompare.com";
/** MTG Compare's Google sign-in client (public by design; Google checks the page's origin). Empty: the Google button is hidden. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_MTG_GOOGLE_CLIENT_ID || "";
export const PREMIUM_SIGN_IN = "/account";
export const PREMIUM_STORE_KEY = "mtg_premium_v1";
/** How long a cached "is a member" answer is trusted before the browser asks again. */
export const PREMIUM_RECHECK_MS = 60 * 60 * 1000;
/** What new members pay from 1 January 2027, 00:00 in Sydney (owner, 8 Dec 2026). */
const RISEN = Date.now() >= Date.UTC(2026, 11, 31, 13, 0, 0);
export const PREMIUM_PRICE_LINE = `7 days free, then ${RISEN ? "US$5.99 a month or US$49.99" : "US$4.99 a month or US$39.99"} a year, cancel any time`;
// 30-day money-back guarantee (owner, 2026-12-16; RiftCompare DECISIONS.md "30-day money-back guarantee instead of a trial"):
// the first monthly or yearly payment of the shared account, refunded on request by email, once per account; passes not covered.
export const MONEY_BACK_LINE = "30-day money-back guarantee";

export interface StoredPremium {
  t: string;
  premium: boolean;
  until: string | null;
  who: string;
  checkedAt: number;
  /** Where the Premium comes from (RiftCompare lib/premium-pass.ts): a one-off pass just ends, a lifetime never does. */
  source?: PremiumSource;
  /** Silver, Gold or Diamond (owner, 2026-12-25); left out by an answer from before the levels, which means Silver. */
  level?: PlanLevel;
  /** False once this account has had its free days (RiftCompare lib/trial-config.ts). */
  trial?: boolean;
}

/** "pass" = a one-off Day/Week/Month pass (ends, never renews, no billing to manage); "lifetime" = Founder; else a plan. */
export type PremiumSource = "pass" | "lifetime" | "subscription" | null;

function parseSource(v: unknown): PremiumSource {
  return v === "pass" || v === "lifetime" || v === "subscription" ? v : null;
}

const parseLevel = (v: unknown): PlanLevel | undefined => (v === "silver" || v === "gold" || v === "diamond" ? v : undefined);

/** A cached "member" stops counting the moment its end passes (a pass ends to the minute), whatever the cache's age. */
function stillActive(until: string | null): boolean {
  if (!until) return true;
  const t = Date.parse(until);
  return Number.isNaN(t) || t > Date.now();
}

/** The token in a `#t=<token>` fragment, or null. Tokens are three base64url parts. */
export function tokenFromHash(hash: string): string | null {
  const m = /^#?(?:.*&)?t=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)(?:&.*)?$/.exec(hash || "");
  return m && m[1].length < 4096 ? m[1] : null;
}

export function readStored(): StoredPremium | null {
  try {
    const v = JSON.parse(localStorage.getItem(PREMIUM_STORE_KEY) || "null") as Partial<StoredPremium> | null;
    if (!v || typeof v.t !== "string" || !v.t) return null;
    return { t: v.t, premium: v.premium === true && stillActive(typeof v.until === "string" ? v.until : null), until: typeof v.until === "string" ? v.until : null, source: "source" in v ? parseSource(v.source) : undefined, level: parseLevel(v.level), trial: typeof v.trial === "boolean" ? v.trial : undefined, who: typeof v.who === "string" ? v.who : "", checkedAt: Number(v.checkedAt) || 0 };
  } catch {
    return null;
  }
}

export function writeStored(v: StoredPremium | null): void {
  try {
    if (v) localStorage.setItem(PREMIUM_STORE_KEY, JSON.stringify(v));
    else localStorage.removeItem(PREMIUM_STORE_KEY);
  } catch {
    /* private window: the member simply signs in again */
  }
}

export type CheckResult = { kind: "ok"; premium: boolean; until: string | null; who: string; source: PremiumSource; level?: PlanLevel; trial?: boolean; renewed?: string } | { kind: "invalid" } | { kind: "error" };

/** Ask RiftCompare what this token is worth right now. "invalid" = sign in again; "error" = could not tell (keep what we had). */
export async function checkToken(token: string): Promise<CheckResult> {
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/sister-premium/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "omit",
    });
    if (r.status === 401) return { kind: "invalid" };
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; premium?: boolean; until?: string | null; who?: string; source?: unknown; level?: unknown; trial?: unknown; token?: unknown };
    // A sliding session (RiftCompare, 16 Dec 2026): a token over a week old comes back renewed for 60 days; keep the new one.
    const renewed = typeof j.token === "string" ? (tokenFromHash(`#t=${j.token}`) ?? undefined) : undefined;
    return r.ok && j.ok ? { kind: "ok", premium: j.premium === true, until: j.until ?? null, who: j.who ?? "", source: parseSource(j.source), level: j.premium === true ? (parseLevel(j.level) ?? "silver") : undefined, trial: typeof j.trial === "boolean" ? j.trial : undefined, renewed } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

/** Re-check (when the cache is stale or `force`), store the answer, and return what to show. */
export async function refreshPremium(force = false): Promise<StoredPremium | null> {
  const cur = readStored();
  if (!cur) return null;
  // Ask again early when a member's end has passed (a pass ran out) or the cache predates the source field.
  const expired = !!cur.until && !stillActive(cur.until);
  if (!force && !expired && !(cur.premium && (cur.source === undefined || cur.level === undefined)) && Date.now() - cur.checkedAt < PREMIUM_RECHECK_MS) return cur;
  const res = await checkToken(cur.t);
  if (res.kind === "invalid") {
    writeStored(null);
    return null;
  }
  if (res.kind === "error") return cur;
  const next = { t: res.renewed ?? cur.t, premium: res.premium, until: res.until, who: res.who, source: res.source, level: res.level, trial: res.trial, checkedAt: Date.now() };
  writeStored(next);
  return next;
}

export interface Watch {
  id: string;
  kind: "restock" | "price";
  region: string;
  targetCents: number | null;
  name: string | null;
  path: string | null;
  priceCents: number | null;
  notifiedAt: string | null;
}

export type WatchesResult = { kind: "ok"; premium: boolean; watches: Watch[] } | { kind: "invalid" } | { kind: "error" };

/** The member's watches on this site; `remove` stops one first. */
export async function loadWatches(token: string, remove?: string): Promise<WatchesResult> {
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/sister-premium/watches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, ...(remove ? { remove } : {}) }),
      credentials: "omit",
    });
    if (r.status === 401) return { kind: "invalid" };
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; premium?: boolean; watches?: Watch[] };
    return r.ok && j.ok && Array.isArray(j.watches) ? { kind: "ok", premium: j.premium === true, watches: j.watches } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

/** One-tap price alert for anyone signed in (free accounts too, 2026-11-19): the token names the address, so no email field and no
 *  confirmation email when the account's address is verified. "active" or "confirm", as the service answers. */
export async function setPriceWatch(token: string, productId: string, region: string, targetCents: number): Promise<{ ok: true; active: boolean } | { ok: false; message: string; signIn?: boolean }> {
  try {
    const r = await fetch("https://riftcompare.com/api/sister-alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: "mtg", productId, region, targetCents, token }),
      credentials: "omit",
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; status?: string; error?: string };
    if (r.ok && j.ok) return { ok: true, active: j.status === "active" };
    return { ok: false, message: j.error || "Couldn't save your alert. Please try again.", signIn: r.status === 401 };
  } catch {
    return { ok: false, message: "Couldn't save your alert. Check your connection and try again." };
  }
}

/** Set a back-in-stock watch for the signed-in member. */
export async function setRestockWatch(token: string, productId: string, region: string): Promise<{ ok: true } | { ok: false; message: string; premium?: boolean }> {
  try {
    const r = await fetch("https://riftcompare.com/api/sister-alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: "mtg", productId, region, kind: "restock", token }),
      credentials: "omit",
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; premium?: boolean };
    if (r.ok && j.ok) return { ok: true };
    return { ok: false, message: j.error || "Couldn't save your watch. Please try again.", premium: j.premium };
  } catch {
    return { ok: false, message: "Couldn't save your watch. Check your connection and try again." };
  }
}

export function untilLine(until: string | null): string {
  if (!until) return "";
  const d = new Date(until);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

type ApiAnswer = { ok?: boolean; error?: string; token?: string; premium?: boolean; until?: string | null; who?: string; url?: string; sent?: boolean };

// WHICH PROMPT SENT THEM (2026-11-22). A sign-in prompt links to /account?src=<surface>; the sign-in page keeps it for two hours (an
// emailed link can come back in another tab) and sends it with the sign-in, so RiftCompare stamps a new account "sister:<site>:<surface>"
// (TCGEmpire lib/sister-premium.ts sisterSignupSource). Event signin_complete {src} counts every sign-in, new or returning.
const SRC_KEY = "signin_src_v1";
export function rememberSignInSource(src: string | null): void {
  if (!src || !/^[a-z][a-z_]{1,19}$/.test(src)) return;
  try {
    localStorage.setItem(SRC_KEY, JSON.stringify({ s: src, at: Date.now() }));
  } catch {
    /* private window: the sign-in is just not attributed */
  }
}
export function signInSource(): string | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(SRC_KEY) || "null") as { s?: string; at?: number } | null;
    return v?.s && Date.now() - Number(v.at) < 2 * 3_600_000 ? v.s : undefined;
  } catch {
    return undefined;
  }
}
/** A finished sign-in: counted once with the prompt that led to it, then forgotten. */
export function trackSignedIn(method: string): void {
  const src = signInSource() ?? "direct";
  trackPremium("signin_complete", { src, method });
  try {
    vercelTrack("signin_complete", { src, method });
  } catch {
    /* analytics is best-effort */
  }
  try {
    localStorage.removeItem(SRC_KEY);
  } catch {
    /* fine */
  }
}

async function premiumApi(path: string, body: unknown): Promise<{ status: number; j: ApiAnswer }> {
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/sister-premium/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
    });
    return { status: r.status, j: ((await r.json().catch(() => ({}))) as ApiAnswer) || {} };
  } catch {
    return { status: 0, j: { error: "Couldn't reach the server. Check your connection and try again." } };
  }
}

export type SignInResult = { ok: true; info: StoredPremium } | { ok: false; message: string };

function keep(j: ApiAnswer): SignInResult {
  if (!j.token) return { ok: false, message: j.error || "Sign-in failed. Try again." };
  const info: StoredPremium = { t: j.token, premium: j.premium === true, until: j.until ?? null, who: j.who ?? "", checkedAt: Date.now() };
  writeStored(info);
  return { ok: true, info };
}

/** "Continue with Google": Google's ID token (from Google Identity Services on this page) for a MTG Compare sign-in. */
export async function signInWithGoogle(credential: string): Promise<SignInResult> {
  const { j } = await premiumApi("sign-in", { method: "google", credential, src: signInSource() });
  return keep(j);
}

/** The page this visitor was going to when asked to sign in (?next=): the emailed link brings them back to it, in any tab or browser. */
export function nextFromUrl(): string | undefined {
  try {
    const n = new URLSearchParams(location.search).get("next") || "";
    return /^\/(?!\/)[\w\-/?=&.]*$/.test(n) ? n : undefined;
  } catch {
    return undefined;
  }
}

/** Email a 20-minute sign-in link (from our alert sender) that lands on /account/verify. */
export async function emailSignInLink(email: string): Promise<{ ok: boolean; message: string }> {
  const { j } = await premiumApi("sign-in", { method: "email", email, next: nextFromUrl() });
  return j.ok && j.sent ? { ok: true, message: `Check ${email} for your sign-in link (it works for 20 minutes).` } : { ok: false, message: j.error || "Couldn't send the email. Try again." };
}

/** The code from an emailed link's `#c=` fragment. */
export function codeFromHash(hash: string): string | null {
  const m = /^#?(?:.*&)?c=([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)(?:&.*)?$/.exec(hash || "");
  return m && m[1].length < 4096 ? m[1] : null;
}

export async function signInWithCode(code: string): Promise<SignInResult> {
  const { j } = await premiumApi("sign-in", { method: "link", code, src: signInSource() });
  return keep(j);
}

/** Open Stripe Checkout for the signed-in member (the first 7 days are free on a first plan). Returns the URL to go to, or a message. */
export async function startCheckout(token: string, plan: "monthly" | "annual", tier: PlanLevel = "silver", store?: { storeName: string; storeUrl: string }): Promise<{ url: string } | { message: string; signIn?: boolean }> {
  const { status, j } = await premiumApi("checkout", { token, plan, ...(tier === "silver" ? {} : { tier }), ...store });
  if (j.url) return { url: j.url };
  if (status === 401) {
    writeStored(null);
    return { message: "Please sign in again.", signIn: true };
  }
  return { message: j.error || "Couldn't open checkout. Try again." };
}

/** Stripe's billing portal for the member (change plan, card, cancel). */
export async function openBilling(token: string): Promise<{ url: string } | { message: string }> {
  const { j } = await premiumApi("portal", { token });
  return j.url ? { url: j.url } : { message: j.error || "Couldn't open billing. Try again." };
}

// A MEMBER STILL SEES THE PLANS (owner, 2026-12-17: "we should still have the prices and page home despite saying you're premium
// so people have the option to change plans"). The plan card asks which plan the member pays, and a monthly plan moves to yearly
// IN PLACE through the shared service (RiftCompare's api/sister-premium/plan): never a checkout, so never a second subscription.
export type MemberPlanInfo = { plan: "monthly" | "annual" | null; canSwitchAnnual: boolean; canUpgradeGold: boolean; canGoSilver: boolean; cancelling: boolean; canKeep: boolean };
export async function loadMemberPlan(token: string): Promise<MemberPlanInfo | null> {
  const { j } = await premiumApi("plan", { token });
  const a = j as unknown as { ok?: boolean; plan?: unknown; canSwitchAnnual?: unknown; canUpgradeGold?: unknown; canGoSilver?: unknown; cancelling?: unknown; canKeep?: unknown };
  if (!a.ok) return null;
  return { plan: a.plan === "monthly" || a.plan === "annual" ? a.plan : null, canSwitchAnnual: a.canSwitchAnnual === true, canUpgradeGold: a.canUpgradeGold === true, canGoSilver: a.canGoSilver === true, cancelling: a.cancelling === true, canKeep: a.canKeep === true };
}
/** Move the member's monthly plan to yearly in place: billed the year now, with credit for the rest of the month. */
export async function switchToAnnual(token: string): Promise<{ ok: true } | { message: string }> {
  const { j } = await premiumApi("plan", { token, action: "switch-annual" });
  const a = j as unknown as { ok?: boolean; error?: unknown };
  return a.ok ? { ok: true } : { message: typeof a.error === "string" ? a.error : "Couldn't change your plan. Try again." };
}

// PREMIUM AND ADS (owner, 2026-12-02): Premium members see all ads, as everyone does. The old ad-free boot script and the
// AdFreeSync component that stamped data-adfree on <html> are gone; globals.css, the gutter ads and the ad dock no longer check
// for it. Premium's value is the price alerts, the collection history and the spreadsheet, never ad removal.
/** Longest history a member's collection keeps, in days; everyone else keeps 60 (lib/vault.ts). */
export const MEMBER_HISTORY_DAYS = 365;

/** Funnel events (GA4, best-effort, consent-respecting): premium_corner_click, premium_view, premium_trial_click, premium_signin_redirect, premium_checkout_open. Added 2026-11-16 because Dex Premium had no numbers at all. */
export function trackPremium(event: string, params: Record<string, unknown> = {}): void {
  try {
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.("event", event, params);
  } catch {
    /* analytics is best-effort */
  }
  // A checkout the pop-up's Premium line started also reads in the pop-up's own funnel (lib/popup-upsell.ts).
  popupUpsellFunnel(event, params);
}

/** Silver to Gold on the same subscription (owner, 2026-12-25): the difference for the time left is charged, never a second plan. */
export async function upgradeToGold(token: string): Promise<{ ok: true } | { message: string }> {
  const { j } = await premiumApi("plan", { token, action: "upgrade-gold" });
  const a = j as unknown as { ok?: boolean; error?: unknown };
  return a.ok ? { ok: true } : { message: typeof a.error === "string" ? a.error : "Couldn't change your plan. Try again." };
}
/** The dashboard's other two changes (owner, 2026-12-25), both on the subscription they have: down to Silver, or renewal back on. */
export async function changeMemberPlan(token: string, action: "downgrade-silver" | "resume"): Promise<{ ok: true } | { message: string }> {
  const { j } = await premiumApi("plan", { token, action });
  const a = j as unknown as { ok?: boolean; error?: unknown };
  return a.ok ? { ok: true } : { message: typeof a.error === "string" ? a.error : "Couldn't change your plan. Try again." };
}
/** A one-off pass (Day, Week, Month): charged once, never renews. */
export async function buyPassFor(token: string, pass: string): Promise<{ url: string } | { message: string; signIn?: boolean }> {
  const { status, j } = await premiumApi("pass", { token, pass });
  if (j.url) return { url: j.url };
  return { message: j.error || "Couldn't open checkout. Try again.", signIn: status === 401 };
}
