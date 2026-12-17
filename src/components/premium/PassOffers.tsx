"use client";

import { lockedFrom } from "@/lib/feature-lock";
import { useEffect, useState } from "react";
import { PREMIUM_SERVICE, readStored, trackPremium } from "@/lib/premium-member";

// One-off Premium passes (owner, 2026-12-11: "once-off premium access, like one day premium access for like $1 … like gym
// memberships"; RiftCompare DECISIONS.md "One-off Premium passes for everyone, and no trials anywhere"). A Day, Week or Month
// pass, charged once, never renewed, nothing to cancel; time is added to the end of what is left. The shared Premium service
// decides who is offered what (never a subscriber; the Founder Lifetime only in its own test) and sends each pass's title,
// price and line, so a price changes there only, never here. Signed out, the open passes come from the public list and the
// button signs in first.
type Pass = { kind: string; label: string; title: string; line: string; cta: string; left: number | null };

async function call(path: string, body: unknown): Promise<{ status: number; j: Record<string, unknown> }> {
  try {
    const r = await fetch(`${PREMIUM_SERVICE}/api/sister-premium/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
    });
    return { status: r.status, j: ((await r.json().catch(() => ({}))) as Record<string, unknown>) || {} };
  } catch {
    return { status: 0, j: { error: "Couldn't reach the server. Check your connection and try again." } };
  }
}

function clean(list: unknown): Pass[] {
  if (!Array.isArray(list)) return [];
  return (list as Partial<Pass>[])
    .filter((p) => p && typeof p.kind === "string" && typeof p.label === "string" && typeof p.title === "string")
    .map((p) => ({ kind: p.kind!, label: p.label!, title: p.title!, line: p.line ?? "", cta: p.cta ?? `Get a ${p.title}`, left: typeof p.left === "number" ? p.left : null }));
}

/** The passes. `bare` draws just the rows, for the plan card's "One-off pass" tab; otherwise a headed block (a pass holder's "Add more time"). */
export function PassOffers({ heading = "Rather not subscribe? Buy a pass", bare = false, readOnly = false }: { heading?: string; bare?: boolean; readOnly?: boolean }) {
  const [passes, setPasses] = useState<Pass[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const cur = readStored();
    setSignedIn(!!cur);
    const got = cur && !readOnly
      ? call("status", { token: cur.t }).then(({ j }) => clean(j.passes))
      : fetch(`${PREMIUM_SERVICE}/api/sister-premium/passes`, { credentials: "omit" })
          .then((r) => r.json())
          .then((j: { passes?: unknown }) => clean(j.passes))
          .catch(() => [] as Pass[]);
    got.then((list) => {
      setPasses(list);
      setLoaded(true);
      if (list.length && !readOnly) trackPremium("premium_pass_shown", { passes: list.map((p) => p.kind).join(","), signed_in: !!cur });
    });
  }, [readOnly]);

  async function buy(kind: string) {
    const cur = readStored();
    trackPremium("premium_pass_click", { pass: kind, signed_in: !!cur, feature: lockedFrom() });
    if (!cur) {
      const feature = lockedFrom();
      const source = feature === "release_watch" || feature === "best_basket" || feature === "market_insights" ? `src=${feature}&` : "";
      location.href = `/account?${source}next=${encodeURIComponent("/premium?plan=passes")}`;
      return;
    }
    setBusy(kind);
    setNote("");
    const { j } = await call("pass", { token: cur.t, pass: kind });
    if (typeof j.url === "string") {
      trackPremium("premium_checkout_open", { plan: `pass-${kind}`, feature: lockedFrom() });
      location.href = j.url;
      return;
    }
    setBusy(null);
    setNote(typeof j.error === "string" ? j.error : "Couldn't open checkout. Try again.");
  }

  if (!passes.length) return bare ? <p className="text-sm text-muted">{loaded ? "Passes aren't on sale for this account." : "Loading passes…"}</p> : null;
  // Stacked rows, never side-by-side cards (owner, 2026-12-11: the three narrow cards squashed the price into the name and the
  // button into three lines): the name and length on the left, one button carrying the price on the right.
  const rows = (
    <>
      <ul className="grid gap-2">
        {(bare && lockedFrom() === "release_watch"
          ? [...passes].sort((a, b) => Number(b.kind === "week") - Number(a.kind === "week"))
          : passes).map((p) => (
          <li key={p.kind} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
            <span className="min-w-0">
              <span className="block font-semibold">{p.title}</span>
              <span className="block text-xs text-muted">
                {passSpan(p.kind)}
                {p.kind === "founder" && p.left !== null ? ` · ${p.left} of 100 left` : ""}
              </span>
            </span>
            {readOnly ? (
              <span className="shrink-0 font-semibold tabular-nums">{p.label}</span>
            ) : (
            <button
              type="button"
              className="btn-primary shrink-0 justify-center px-4 tabular-nums"
              disabled={busy !== null}
              onClick={() => buy(p.kind)}
              aria-label={`${p.cta}, ${p.label}`}
            >
              {busy === p.kind ? "Opening…" : p.label}
            </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Charged once, never renews, nothing to cancel.{signedIn ? "" : " You sign in first, then pay with Stripe."}</p>
      {note && <p className="mt-3 text-sm text-red-600" aria-live="polite">{note}</p>}
    </>
  );
  if (bare) return <div data-pass-offers>{rows}</div>;
  return (
    <div id="passes" className="border-t border-line px-6 py-5 sm:px-8" data-pass-offers>
      <p className="text-sm font-semibold">{heading}</p>
      <p className="mb-3 mt-1 text-xs text-muted">Every Premium feature for a set time.</p>
      {rows}
    </div>
  );
}

/** How long a pass lasts, in two words. */
function passSpan(kind: string): string {
  return kind === "day" ? "24 hours" : kind === "week" ? "7 days" : kind === "month" ? "30 days" : kind === "founder" ? "Premium for good" : "";
}

/** "Ends in 5 h 12 min": a pass's time left, updated each minute, so a member always sees exactly when it stops. */
export function PassTimeLeft({ until }: { until: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (now === null || !until) return null;
  const left = Date.parse(until) - now;
  if (!(left > 0)) return <>ended</>;
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  return <>ends in {d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m} min` : `${Math.max(1, m)} min`}</>;
}
