"use client";

import { useEffect, useState } from "react";
import { ALERT_PRIVACY } from "@/components/PriceAlertForm";
import { track } from "@/lib/track";
import { PUSH_SERVICE, PUSH_SITE, PUSH_TOPICS, pushKeyFor, urlBase64ToBytes, type PushTopic } from "@/lib/web-push";

// "Notify me" with browser push (lib/web-push.ts). Nothing is asked or registered until the button is pressed, and the permission
// prompt is the browser's own. Hidden where push is not supported (most iPhone tabs), where notifications are blocked, and until the
// push service says it sends this topic. The same button turns it off. Events: push_optin {topic}, push_optout {topic}.
const LABEL: Record<PushTopic, { cta: string; on: string; what: string }> = {
  restock: { cta: "Notify me when Magic boxes are back in stock", on: "You'll get a notification when something comes back in stock in the US.", what: "sealed Magic comes back in stock at a US store" },
  preorders: { cta: "Notify me when new pre-orders open", on: "You'll get a notification when a new set's pre-orders open.", what: "a new set's pre-orders open at a US store" },
};
const stored = (topic: PushTopic) => `mc_push_${topic}`;

type State = "hidden" | "off" | "busy" | "on" | "denied" | "error";

async function post(body: unknown): Promise<boolean> {
  const r = await fetch(PUSH_SERVICE, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean };
  return r.ok && !!j.ok;
}

export function WebPushButton({ topic, className = "" }: { topic: PushTopic; className?: string }) {
  const [s, setS] = useState<State>("hidden");
  const [key, setKey] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || Notification.permission === "denied") return;
    let live = true;
    (async () => {
      const r = await fetch(PUSH_SERVICE);
      const k = r.ok ? pushKeyFor(await r.json(), topic) : null;
      if (!k) return;
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (!live) return;
      setKey(k);
      setS(sub && localStorage.getItem(stored(topic)) === "1" ? "on" : "off");
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [topic]);

  async function enable() {
    setS("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setS(perm === "denied" ? "denied" : "off");
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(key) as BufferSource }));
      if (!(await post({ action: "subscribe", site: PUSH_SITE, topic, subscription: sub.toJSON() }))) return setS("error");
      localStorage.setItem(stored(topic), "1");
      track("push_optin", { topic });
      setS("on");
    } catch {
      setS("error");
    }
  }

  async function disable() {
    setS("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub && !(await post({ action: "unsubscribe", site: PUSH_SITE, topic, endpoint: sub.endpoint }))) return setS("on");
      localStorage.removeItem(stored(topic));
      // The browser subscription is shared by the topics: drop it only when no topic is left.
      if (sub && !PUSH_TOPICS.some((t) => localStorage.getItem(stored(t)) === "1")) await sub.unsubscribe();
      track("push_optout", { topic });
      setS("off");
    } catch {
      setS("on");
    }
  }

  if (s === "hidden") return null;
  const t = LABEL[topic];
  return (
    <div className={`max-w-md text-sm ${className}`} data-web-push={topic}>
      {s === "on" ? (
        <p aria-live="polite">
          {t.on}{" "}
          <button type="button" className="underline" onClick={disable}>
            Turn off
          </button>
        </p>
      ) : (
        <button type="button" className="btn-ghost min-h-11 w-full" onClick={enable} disabled={s === "busy"}>
          {s === "busy" ? "Working…" : t.cta}
        </button>
      )}
      {s === "denied" && <p className="mt-1 text-xs text-muted">Notifications are blocked in this browser. Allow them for this site in the browser&rsquo;s settings, then try again.</p>}
      {s === "error" && (
        <p className="mt-1 text-xs" role="alert">
          Couldn&rsquo;t turn that on. Please try again.
        </p>
      )}
      {s !== "on" && (
        <p className="mt-1 text-xs text-muted">
          Free, no account, no email. One browser notification when {t.what}, at most one a day; turn it off here any time (
          <a className="underline" href={ALERT_PRIVACY}>
            privacy
          </a>
          ).
        </p>
      )}
    </div>
  );
}
