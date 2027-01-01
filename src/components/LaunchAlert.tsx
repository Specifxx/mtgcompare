"use client";

// The pre-order page's launch alert (lib/launch.ts, owner 2026-12-21). A watch on RiftCompare's shared alert service for the feed
// item "launch:<set code>", which the feed publishes only after the street date: one email when the set's Play Booster Box is in
// stock in the visitor's region, at or under Wizards' US MSRP where one is published, else at any price (and the form says so).
// This site keeps no address. Events fire on a submit only.
import { useState, type FormEvent } from "react";
import { track } from "@vercel/analytics";
import { ALERT_PRIVACY, ALERT_SERVICE } from "@/components/PriceAlertForm";

// Written out, not imported: lib/alert-feed.ts reads files. tests/launch.test.ts pins it equal to ALERT_SITE_KEY.
export const LAUNCH_SITE_KEY = "mtg";

type State = { status: "idle" | "sending" } | { status: "done"; confirm: boolean } | { status: "error"; message: string };

/** Where the form stands: the whole card on the pre-order page, one slim row everywhere else (2027-01-01). Sent with the event, so each place is read on its own. */
export type LaunchPlace = "preorder" | "home" | "guide" | "set";

export function LaunchAlert({
  setCode,
  setName,
  region,
  regionName,
  msrpCents,
  msrpLabel,
  released,
  className = "mt-6 max-w-2xl",
  place = "preorder",
}: {
  setCode: string;
  setName: string;
  region: string;
  regionName: string;
  /** Wizards' published MSRP for the box in this region, or null (never invented). */
  msrpCents: number | null;
  msrpLabel: string | null;
  released: boolean;
  className?: string;
  place?: LaunchPlace;
}) {
  const [state, setState] = useState<State>({ status: "idle" });
  const atMsrp = msrpCents != null;
  const when = released ? "" : " from release day";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (String(f.get("website") ?? "")) return setState({ status: "done", confirm: true });
    setState({ status: "sending" });
    track("launch_alert_submit", { region, set: setCode, msrp: atMsrp, place });
    try {
      const r = await fetch(ALERT_SERVICE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: LAUNCH_SITE_KEY,
          productId: `launch:${setCode}`,
          region,
          email: String(f.get("email") ?? ""),
          ...(atMsrp ? { kind: "price", targetCents: msrpCents } : { kind: "restock" }),
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; status?: string; error?: string };
      if (r.ok && j.ok) {
        track("alert_created", { region, weekly: false, prominent: true, surface: "launch", place });
        setState({ status: "done", confirm: j.status !== "active" });
      } else setState({ status: "error", message: j.error || "Couldn't save your alert. Please try again." });
    } catch {
      setState({ status: "error", message: "Couldn't save your alert. Check your connection and try again." });
    }
  }

  const promise = atMsrp
    ? `One email${when}, the moment a store in ${regionName} has a ${setName} Play Booster Box in stock at or under MSRP (${msrpLabel}).`
    : `Wizards hasn't published an MSRP for ${setName} boxes, so we'll send one email${when}, the moment a store in ${regionName} has a Play Booster Box in stock, with its price.`;

  if (state.status === "done") {
    return (
      <div role="status" className={`rounded-xl border border-line bg-surface p-4 ${className}`}>
        <strong>{state.confirm ? "Check your inbox to confirm." : "Done. Your alert is on."}</strong>
        <p className="mt-1 text-sm text-muted">{state.confirm ? "One click in the email we just sent, then: " : ""}{promise}</p>
      </div>
    );
  }
  if (place !== "preorder") {
    return (
      <form onSubmit={submit} className={`rounded-xl border border-line bg-surface p-4 ${className}`} data-launch-alert={setCode} data-place={place}>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-center md:gap-6">
          <div className="min-w-0">
            <label htmlFor={`launch-email-${place}`} className="block font-semibold">
              Get an email when {setName} {atMsrp ? "is in stock at MSRP" : "boxes are in stock"}
            </label>
            <p className="mt-1 text-sm text-muted">
              {`One email${when}, when a store in ${regionName} has a Play Booster Box in stock${atMsrp ? ` at or under ${msrpLabel}` : ", with its price"}.`} Free, no account; we email once to confirm.{" "}
              <a href={ALERT_PRIVACY} className="underline">
                Privacy
              </a>
            </p>
          </div>
          <div className="min-w-0">
            <div className="flex gap-2">
              <input id={`launch-email-${place}`} name="email" type="email" required autoComplete="email" placeholder="Your email address" className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-transparent px-3 text-base" />
              <button type="submit" disabled={state.status === "sending"} className="btn btn-primary min-h-11 shrink-0">
                {state.status === "sending" ? "Saving…" : "Email me"}
              </button>
            </div>
            {state.status === "error" && (
              <p role="alert" className="mt-2 text-sm" style={{ color: "#c0392b" }}>
                {state.message}
              </p>
            )}
          </div>
        </div>
        <div style={{ position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" }} aria-hidden="true">
          <label>
            Website <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      </form>
    );
  }
  return (
    <form onSubmit={submit} className={`rounded-xl border border-line bg-surface p-4 ${className}`} data-launch-alert={setCode}>
      <label htmlFor="launch-email" className="block font-semibold">
        {atMsrp ? `Tell me when ${setName} is in stock under MSRP` : `Tell me when ${setName} is in stock`}
      </label>
      <p className="mt-1 text-sm text-muted">{promise}</p>
      <div className="mt-2 flex max-w-xl flex-col gap-2 sm:flex-row">
        <input id="launch-email" name="email" type="email" required autoComplete="email" placeholder="Your email address" className="min-h-11 flex-1 rounded-lg border border-line bg-transparent px-3 text-sm" />
        <button type="submit" disabled={state.status === "sending"} className="btn btn-primary min-h-11">
          {state.status === "sending" ? "Saving…" : "Notify me"}
        </button>
      </div>
      <div style={{ position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" }} aria-hidden="true">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.status === "error" && (
        <p role="alert" className="mt-2 text-sm" style={{ color: "#c0392b" }}>
          {state.message}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        Free, no account. We email once to confirm, then once when it&rsquo;s true. Every email has a stop link. Sent by our shared alert
        service (<a href={ALERT_PRIVACY} className="underline">privacy</a>).
      </p>
    </form>
  );
}
