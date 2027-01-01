"use client";

import { useEffect, useState } from "react";
import { TRIAL_DAYS } from "@/lib/plans";
import { SaleTail } from "./sale";

// Shown above the sign-in form only to someone who pressed a plan's trial button signed out (?next=/premium?plan=...&go=1): signing in
// is the one step left, and the trial they pressed is what comes next. The same file on every site.

/** True when signing in goes straight on to a trial checkout. */
export function leadsToTrial(next: string | null): boolean {
  return !!next && /^\/premium\?(?:.*&)?plan=(?:silver|gold)(?:&|$)/.test(next) && /[?&]go=1(?:&|$)/.test(next);
}

export function TrialNote() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(leadsToTrial(new URLSearchParams(location.search).get("next"))), []);
  if (!on) return null;
  return (
    <p data-trial-note="" style={{ margin: "0 0 1rem", padding: ".7rem .9rem", borderRadius: 12, border: "1px solid color-mix(in srgb, currentColor 18%, transparent)", fontSize: ".9375rem", lineHeight: 1.5 }}>
      <strong>Sign in, then start your {TRIAL_DAYS}-day free trial.</strong> $0 today on your first plan. Cancel in the {TRIAL_DAYS} days and pay nothing.<SaleTail />
    </p>
  );
}
