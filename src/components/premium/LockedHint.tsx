"use client";
import Link from "next/link";
import { LOCKED_FEATURES, upgradeHref, type LockedFeature } from "@/lib/feature-lock";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { SaleTail } from "@/components/plans/sale";

/** The prompt a padlocked control opens in place: what it is, what Premium costs, one button. Shown only after a press (never on load). */
export function LockedHint({ feature, signedIn, onClose }: { feature: LockedFeature; signedIn: boolean; onClose: () => void }) {
  return (
    <div role="status" className="mb-3 flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink">
      <span><strong>{LOCKED_FEATURES[feature]}</strong> {feature === "saved_views" ? "keep your favourite filters one tap away." : "show only products priced well under the market median."} A Premium feature · {PREMIUM_PRICE_LINE}.<SaleTail /></span>
      <Link href={upgradeHref(feature)} prefetch={false} className="btn-primary min-h-10 px-4">{signedIn ? "See Premium" : "Try it free for 7 days"}</Link>
      <button type="button" className="font-semibold text-muted underline-offset-2 hover:text-ink hover:underline" onClick={onClose}>Not now</button>
    </div>
  );
}

/** A small padlock for locked controls (decorative: the control's own label says what it is). */
export function LockGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="mr-1 inline h-3 w-3 align-[-1px]" fill="currentColor">
      <path d="M11 6V4.5a3 3 0 0 0-6 0V6H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1Zm-4.5 0V4.5a1.5 1.5 0 0 1 3 0V6h-3Z" />
    </svg>
  );
}
