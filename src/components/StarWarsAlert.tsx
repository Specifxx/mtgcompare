"use client";

// The Star Wars hub's "email me when pre-orders open" form (lib/star-wars.ts). A back-in-stock watch on RiftCompare's shared alert
// service (kind "restock", the same double opt-in as every price alert): one email when a store in the visitor's region first has a
// priced pre-order for a Star Wars set product. This site keeps no address; only the site key, the feed item id, the region and the
// address are sent. Events fire on a click (never on mount), so @vercel/analytics is loaded by then.
import { useEffect, useState, type FormEvent } from "react";
import { track } from "@vercel/analytics";
import { ALERT_PRIVACY, ALERT_SERVICE } from "@/components/PriceAlertForm";

// Written out, not imported: lib/alert-feed.ts reads files and lib/star-wars.ts pulls in the whole set list, neither belongs in a
// client bundle. tests/star-wars.test.ts pins both equal to ALERT_SITE_KEY and STAR_WARS_ALERT_ID.
export const SW_SITE_KEY = "mtg";
export const SW_ALERT_ID = "watch:star-wars";

type State = { status: "idle" | "sending" } | { status: "done"; confirm: boolean } | { status: "error"; message: string };

export function StarWarsAlert({ region, regionName }: { region: string; regionName: string }) {
  const [state, setState] = useState<State>({ status: "idle" });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (String(f.get("website") ?? "")) return setState({ status: "done", confirm: true });
    setState({ status: "sending" });
    track("sw_alert_submit", { region });
    try {
      const r = await fetch(ALERT_SERVICE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site: SW_SITE_KEY, productId: SW_ALERT_ID, region, email: String(f.get("email") ?? ""), kind: "restock" }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; status?: string; error?: string };
      if (r.ok && j.ok) {
        track("alert_created", { region, weekly: false, prominent: true, surface: "star-wars" });
        setState({ status: "done", confirm: j.status !== "active" });
      } else setState({ status: "error", message: j.error || "Couldn't save your alert. Please try again." });
    } catch {
      setState({ status: "error", message: "Couldn't save your alert. Check your connection and try again." });
    }
  }

  if (state.status === "done") {
    return (
      <div role="status" className="rounded-xl border border-line bg-surface p-4">
        <strong>{state.confirm ? "Check your inbox to confirm." : "Done. Your alert is on."}</strong>
        <p className="mt-1 text-sm text-muted">
          {state.confirm ? "One click in the email we just sent, then we" : "We"} email you once when a store in {regionName} has a priced MTG Star Wars pre-order.
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="rounded-xl border border-line bg-surface p-4" data-sw-alert="">
      <label htmlFor="sw-email" className="block text-sm font-semibold">
        Email me when MTG Star Wars pre-orders open in {regionName}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input id="sw-email" name="email" type="email" required autoComplete="email" placeholder="Your email address" className="min-h-11 flex-1 rounded-lg border border-line bg-transparent px-3 text-sm" />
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
        Free, no account. We email once to confirm, then once when a store in {regionName} has a priced pre-order. Every email has a stop link, and the alert ends after six months. Sent by our
        shared alert service (<a href={ALERT_PRIVACY} className="underline">privacy</a>).
      </p>
    </form>
  );
}

/**
 * Counts clicks from the hub's product links (`data-sw` on the link: "ub:<set code>" from the Universes Beyond table, "set:<code>"
 * from the Star Wars product list) as one Vercel event, `sw_click`. Listens on the page; a click only, never on mount.
 */
export function StarWarsClicks() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-sw]");
      if (a) track("sw_click", { target: a.dataset.sw ?? "" });
    };
    document.addEventListener("click", on, { capture: true });
    return () => document.removeEventListener("click", on, { capture: true });
  }, []);
  return null;
}
