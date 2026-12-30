"use client";

import { CheckInDot } from "@/components/plans/DayBar";
import { useEffect, useState } from "react";
import { usePremium } from "./usePremium";
import { Avatar, readAvatarCache, type AvatarCache } from "@/components/account/avatars";

// The header's account entry (owner, 2026-11-19: "a login or sign up button, very visible for new … or non-logged in users": signed
// out, it is a filled button in the site's own colour with "Sign in" from 340px wide) (2026-11-18; owner 2026-11-19: "the login/signup button should be visible for all sites", phones too):
// "Sign in" with its words from 400px wide (the person icon alone on the narrowest phones, so search keeps its room) while this browser has no account token; once signed in, the person icon (with "Account"
// from xl), and a gold dot for a Premium member. It opens /account, the account hub. Browser-only: the server HTML is the same for
// everyone (the CDN keeps one copy of every page), so it starts as "Sign in".
// Seven things share a phone's row here (Premium's star is on every width), so from 340 to 389px "Sign in" stands without the person:
// with it the menu button was 9px off a 360px screen (2026-12-22).
export function AccountHeaderLink({ className = "" }: { className?: string }) {
  const v = usePremium();
  const signedIn = v.status === "member" || v.status === "free";
  // Signed in, the member's own picture (owner, 2026-11-30), once the profile page has read it into this browser.
  const who = signedIn ? v.info.who : null;
  const [pic, setPic] = useState<AvatarCache | null>(null);
  useEffect(() => {
    if (who === null) return setPic(null);
    const read = () => setPic(readAvatarCache(who));
    read();
    window.addEventListener("acct-avatar", read);
    return () => window.removeEventListener("acct-avatar", read);
  }, [who]);
  // How many prices fell or came back since they last looked (lib/since-visit.ts, 2026-12-28): the reason to open the account, on every
  // page a returning member lands on. Read when the browser is idle; it asks for nothing unless an earlier visit left something to compare.
  const [news, setNews] = useState(0);
  useEffect(() => {
    if (!signedIn) return setNews(0);
    let live = true;
    const count = () => {
      import("@/lib/since-visit").then((m) => m.countChanges()).then((n) => live && setNews(n), () => {});
    };
    const idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(count, { timeout: 4000 }) : window.setTimeout(count, 2000);
    const onShown = () => import("@/lib/since-visit").then((m) => live && setNews(m.readSince().tally?.n ?? 0), () => {});
    window.addEventListener("ce-since-change", onShown);
    return () => {
      live = false;
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      window.removeEventListener("ce-since-change", onShown);
    };
  }, [signedIn]);
  const showPic = !!pic && (!!pic.pick || !!pic.photo);
  return (
    <a
      href="/account"
      aria-label={signedIn ? `My account${v.status === "member" ? " (Premium)" : ""}${news ? `, ${news === 1 ? "1 price" : `${news} prices`} better since you last looked` : ""}` : "Sign in or create a free account"}
      data-account-link
      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold transition sm:px-3.5 ${signedIn ? "border border-line bg-surface text-ink hover:border-ink/30" : "bg-brand text-brand-ink shadow-sm hover:brightness-110"} ${className}`}
    >
{showPic ? <Avatar pick={pic!.pick} photo={pic!.photo} who={pic!.handle || pic!.who} size={22} className="-ml-1" /> : <svg aria-hidden viewBox="0 0 20 20" className={`h-4 w-4 fill-none stroke-current ${signedIn ? "" : "min-[340px]:max-[390px]:hidden"}`} strokeWidth="1.7"><circle cx="10" cy="7" r="3.2" /><path d="M3.8 17c.8-3.1 3.2-4.8 6.2-4.8s5.4 1.7 6.2 4.8" strokeLinecap="round" /></svg>}
      {signedIn && <CheckInDot pin />}
      {signedIn ? <span className="hidden xl:inline">Account</span> : <span className="hidden whitespace-nowrap min-[340px]:inline">Sign in</span>}
      {news > 0 ? (
        <span aria-hidden data-account-news className="absolute -right-1 -top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-brand px-1 text-[11px] font-bold leading-none text-brand-ink ring-2 ring-bg">
          {news > 9 ? "9+" : news}
        </span>
      ) : v.status === "member" && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-bg" />}
    </a>
  );
}

/** "Premium" in the header for everyone who is not a member yet (owner, 2026-11-19: "premium should also be visible"; 2026-12-15: "make
 * the premium button more visible … like Rift Compare and Dex Compare"): plain text since 2026-12-28 ("more subtle"). Where the row is tight (`word`
 * hides the label) it is the star alone, still a 36px target with its own name. Plain link, no pop-up. */
