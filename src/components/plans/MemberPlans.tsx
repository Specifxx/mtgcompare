"use client";

import { useEffect, useState, type ReactNode } from "react";
import { readStored, refreshPremium, trackPremium, untilLine, writeStored, MONEY_BACK_LINE } from "@/lib/premium-member";
import { lockedFrom } from "@/lib/feature-lock";
import { usePremium } from "@/components/premium/usePremium";
import { SILVER_NEXT, SILVER_NOW, TIER_NAME } from "@/lib/plans";
import { Medal } from "./PlanArt";
import { PlanPage } from "./PlanPage";
import { openBilling } from "./plan-adapter";

// THE PLAN PAGE ON A SISTER SITE (owner, 2026-12-25): the account strip for whoever is signed in, then the plans. A member still
// sees the plans (owner, 2026-12-17), never a second checkout: PlanPage offers them an in-place change or billing only.

// Premium's price rise (owner, 8 Dec 2026): 1 January 2027, 00:00 in Sydney, for new subscribers. The page is cached, so the
// visitor's own clock decides after the first paint, and the prices change with the note.
export const PREMIUM_RISE_CUTOVER_MS = Date.UTC(2026, 11, 31, 13, 0, 0);

export function MemberPlans({ photos, region, views, extra }: {
  photos: { src: string; name: string }[];
  region?: string;
  /** Links for a member's strip, such as their watch list. */
  views: { href: string; label: string }[];
  /** Drawn between the strip and the plans, knowing whether the visitor is a member. */
  extra?: (member: boolean) => ReactNode;
}) {
  const v = usePremium();
  const [risen, setRisen] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => setRisen(Date.now() >= PREMIUM_RISE_CUTOVER_MS), []);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("plan") === "passes") document.getElementById("passes")?.scrollIntoView({ block: "center" });
    if (q.get("welcome") !== "1") return;
    setWelcome(true);
    history.replaceState(null, "", location.pathname);
    // Stripe's webhook lands within seconds; ask again so the page shows the new plan. Someone who already had one waits for
    // the change itself, so the page never reloads on the old answer.
    const before = readStored();
    const again = (n: number) =>
      refreshPremium(true).then((info) => {
        const changed = !before?.premium || info?.until !== before.until || info?.source !== before.source || info?.level !== before.level;
        if (info?.premium && (changed || n === 0)) location.reload();
        else if (n > 0) setTimeout(() => again(n - 1), 3000);
      });
    void again(5);
  }, []);

  useEffect(() => {
    if (v.status !== "loading") trackPremium("premium_view", { state: v.status, feature: lockedFrom() });
    // once per page view, when the membership state is known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.status === "loading"]);

  const signOut = () => {
    writeStored(null);
    location.reload();
  };
  const info = v.status === "member" || v.status === "free" ? v.info : null;
  const level = v.status === "member" ? (v.info.level ?? "silver") : null;
  const until = info ? untilLine(info.until) : null;
  return (
    <div data-member-plans>
      {info && (
        <div className="pl pl-you">
          {level && <Medal tier={level} size={34} uid="you" />}
          <p>
            <b>{level ? (welcome ? `Welcome to ${TIER_NAME[level]}` : info.source === "pass" ? "Your pass is on" : `You're on ${TIER_NAME[level]}`) : "You're on Bronze"}</b>
            <span>
              {info.who ? `Signed in as ${info.who}` : "Signed in"}
              {level && info.source === "lifetime" && " · Founder Lifetime, nothing renews"}
              {level && info.source === "pass" && until && ` · ends ${until}, never renews`}
              {level && info.source === "subscription" && until && ` · paid until ${until}`}
            </span>
          </p>
          <div>
            {level && views.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
            {level && info.source === "subscription" && <button type="button" onClick={async () => setNote(await openBilling())}>Manage billing</button>}
            <button type="button" onClick={signOut}>Sign out</button>
          </div>
          {note && <p role="alert">{note}</p>}
        </div>
      )}
      {extra?.(!!level)}
      <PlanPage
        silver={risen ? SILVER_NEXT : SILVER_NOW}
        photos={photos}
        region={region}
        guarantee={MONEY_BACK_LINE}
        note={!risen && (!level || info?.source === "pass") ? (
          <p className="pl-note" data-price-rise>
            <strong>Price going up: lock in US$4.99 a month now.</strong> Silver goes to US$5.99 a month or US$49.99 a year on 1 January 2027. Join before then and you keep today&rsquo;s price for as long as you stay.
          </p>
        ) : null}
        after={v.status === "out" ? <p className="pl-terms">Already a member? <a href="/account?next=%2Fpremium" className="pl-signin">Sign in</a></p> : null}
      />
    </div>
  );
}
