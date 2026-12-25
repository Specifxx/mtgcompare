"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { usePremium } from "./usePremium";

// The top of the phone menu (owner, 2026-11-19: sign-in and Premium visible on every site): the account (Sign in, or Account)
// and the theme switch; Premium is the first row of the menu below, with everything in it (PremiumMenuList) (the header gives its place to Sign in on phones).
export function MenuAccount({ onNavigate }: { onNavigate: () => void }) {
  const v = usePremium();
  const signedIn = v.status === "member" || v.status === "free";
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line py-3">
      <a href="/account" onClick={onNavigate} className="btn-ghost min-h-11">
        {signedIn ? "My account" : "Sign in / Sign up"}
      </a>
      {v.status === "member" && (
        <a href="/collection" onClick={onNavigate} className="btn-ghost min-h-11">
          My collection
        </a>
      )}
      <ThemeToggle className="ml-auto" />
    </div>
  );
}
