"use client";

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

export function PassOffers({ heading = "Rather not subscribe? Buy a pass" }: { heading?: string }) {
  const [passes, setPasses] = useState<Pass[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const cur = readStored();
    setSignedIn(!!cur);
    const got = cur
      ? call("status", { token: cur.t }).then(({ j }) => clean(j.passes))
      : fetch(`${PREMIUM_SERVICE}/api/sister-premium/passes`, { credentials: "omit" })
          .then((r) => r.json())
          .then((j: { passes?: unknown }) => clean(j.passes))
          .catch(() => [] as Pass[]);
    got.then((list) => {
      setPasses(list);
      if (list.length) trackPremium("premium_pass_shown", { passes: list.map((p) => p.kind).join(","), signed_in: !!cur });
    });
  }, []);

  async function buy(kind: string) {
    const cur = readStored();
    trackPremium("premium_pass_click", { pass: kind, signed_in: !!cur });
    if (!cur) {
      location.href = `/account?next=${encodeURIComponent("/premium#passes")}`;
      return;
    }
    setBusy(kind);
    setNote("");
    const { j } = await call("pass", { token: cur.t, pass: kind });
    if (typeof j.url === "string") {
      trackPremium("premium_checkout_open", { plan: `pass-${kind}` });
      location.href = j.url;
      return;
    }
    setBusy(null);
    setNote(typeof j.error === "string" ? j.error : "Couldn't open checkout. Try again.");
  }

  if (!passes.length) return null;
  return (
    <div id="passes" className="border-t border-line px-6 py-5 sm:px-8" data-pass-offers>
      <p className="text-sm font-semibold">{heading}</p>
      <p className="mt-1 text-xs text-muted">Every Premium feature for a set time. Charged once, never renews, nothing to cancel.</p>
      <div className={`mt-3 grid gap-3 ${passes.length > 3 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        {passes.map((p) => (
          <div key={p.kind} className="rounded-xl border border-line p-4">
            <p className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{p.title}</span>
              <span className="font-display text-xl font-bold">{p.label}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              {p.line}
              {p.kind === "founder" && p.left !== null ? ` ${p.left} of 100 places left.` : ""}
            </p>
            <button type="button" className="btn-ghost mt-3 w-full justify-center" disabled={busy !== null} onClick={() => buy(p.kind)}>
              {busy === p.kind ? "Opening secure checkout…" : signedIn ? p.cta : "Sign in to buy"}
            </button>
          </div>
        ))}
      </div>
      {note && <p className="mt-3 text-sm text-red-600" aria-live="polite">{note}</p>}
    </div>
  );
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
