"use client";

import { useEffect, useState } from "react";
import { usePremium } from "./usePremium";
import { trackPremium } from "@/lib/premium-member";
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
  const showPic = !!pic && (!!pic.pick || !!pic.photo);
  return (
    <a
      href="/account"
      aria-label={signedIn ? (v.status === "member" ? "My account (Premium)" : "My account") : "Sign in or create a free account"}
      data-account-link
      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold transition sm:px-3.5 ${signedIn ? "border border-line bg-surface text-ink hover:border-ink/30" : "bg-brand text-brand-ink shadow-sm hover:brightness-110"} ${className}`}
    >
{showPic ? <Avatar pick={pic!.pick} photo={pic!.photo} who={pic!.handle || pic!.who} size={22} className="-ml-1" /> : <svg aria-hidden viewBox="0 0 20 20" className={`h-4 w-4 fill-none stroke-current ${signedIn ? "" : "min-[340px]:max-[390px]:hidden"}`} strokeWidth="1.7"><circle cx="10" cy="7" r="3.2" /><path d="M3.8 17c.8-3.1 3.2-4.8 6.2-4.8s5.4 1.7 6.2 4.8" strokeLinecap="round" /></svg>}
      {signedIn ? <span className="hidden xl:inline">Account</span> : <span className="hidden whitespace-nowrap min-[340px]:inline">Sign in</span>}
      {v.status === "member" && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-bg" />}
    </a>
  );
}

/** "Premium" in the header for everyone who is not a member yet (owner, 2026-11-19: "premium should also be visible"; 2026-12-15: "make
 * the premium button more visible … like Rift Compare and Dex Compare"): the gold pill at EVERY width. Where the row is tight (`word`
 * hides the label) it is the gold star alone, still a 36px target with its own name. Plain link, no pop-up. */
export function PremiumHeaderLink({ className = "", word = "" }: { className?: string; word?: string }) {
  const v = usePremium();
  if (v.status === "member") return null;
  return (
    <a
      href="/premium"
      aria-label="Premium"
      title="See Premium"
      data-premium-link
      onClick={() => trackPremium("header_premium_click", {})}
      className={`inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[#fbbf24] px-2.5 text-sm font-bold text-[#3b2400] transition-opacity hover:opacity-90 sm:px-3.5 ${className}`}
    >
      <span aria-hidden>★</span>
      <span className={word}>Premium</span>
    </a>
  );
}
