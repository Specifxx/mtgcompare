"use client";

import { useEffect, useState, type ReactNode } from "react";
import { readStored, refreshPremium, trackPremium, MONEY_BACK_LINE, PREMIUM_STORE_KEY } from "@/lib/premium-member";
import { lockedFrom } from "@/lib/feature-lock";
import { usePremium } from "@/components/premium/usePremium";
import { RISE_DAY, SILVER_NEXT, riseNoteOn, silverPrice, usd } from "@/lib/plans";
import { MemberHome } from "./MemberHome";
import { PlanPage } from "./PlanPage";
import { signOut, type MemberInfo } from "./plan-adapter";

// THE PLAN PAGE ON A SISTER SITE (owner, 2026-12-25): the plans, or for a member their dashboard (MemberHome), with the plans one
// press away inside it. Never a second checkout: PlanPage offers a member an in-place change or billing only.

// Silver's next price rise is in lib/plans.ts. The page is cached, so the visitor's own clock says what Silver costs and whether the note
// shows; the note waits for the browser, so a stored page never carries one past its day.

export function MemberPlans({ region, views, extra }: {
  region?: string;
  /** A member's own pages on this site, watches first, such as their watch list. */
  views: { href: string; label: string }[];
  /** This site's own block, knowing whether the visitor is a member. */
  extra?: (member: boolean) => ReactNode;
}) {
  const v = usePremium();
  const [silver] = useState(() => silverPrice());
  const [note, setNote] = useState(false);
  const [welcome, setWelcome] = useState(false);
  useEffect(() => setNote(riseNoteOn()), []);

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

  const member = v.status === "member";
  const free = v.status === "free" ? v.info : null;
  const pass = member && v.info.source === "pass";
  const plans = (m?: MemberInfo) => (
    <PlanPage
      embedded={!!m}
      member={m}
      silver={silver}
      region={region}
      guarantee={MONEY_BACK_LINE}
      note={note && (!member || pass) ? (
        <p className="pl-note" data-price-rise>
          <strong>Price going up: lock in US{usd(silver.month)} a month now.</strong> Silver goes to US{usd(SILVER_NEXT.month)} a month or US{usd(SILVER_NEXT.year)} a year on {RISE_DAY}. Join before then and you keep today&rsquo;s price for as long as you stay.
        </p>
      ) : null}
      after={v.status === "out" ? <p className="pl-terms">Already a member? <a href="/account?next=%2Fpremium" className="pl-signin">Sign in</a></p> : null}
    />
  );
  return (
    <div data-member-plans data-wait={v.status === "loading" ? "" : undefined}>
      {/* A known member's browser never draws the sales page first: the mark is set before paint, and member.css reads it. */}
      <script dangerouslySetInnerHTML={{ __html: `try{if(JSON.parse(localStorage.getItem(${JSON.stringify(PREMIUM_STORE_KEY)})).premium)document.documentElement.setAttribute("data-plm","")}catch(e){}` }} />
      {free && (
        <div className="pl pl-signed">
          <p><b>You&rsquo;re on Bronze</b><span>{free.who ? `Signed in as ${free.who}` : "Signed in"}</span></p>
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      )}
      {member ? <MemberHome region={region} views={views} welcome={welcome} extra={extra?.(true)} plans={plans} /> : <>{extra?.(false)}{plans()}</>}
    </div>
  );
}
