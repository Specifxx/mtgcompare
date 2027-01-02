"use client";

// Vercel Web Analytics that starts at the visitor's first tap, key, scroll or mouse move (lib/human-visit.ts says why: page-loading
// robots cost US$25 on 1 January 2027), and then counts buy clicks only (KEEP_EVENTS there). Use this in place of <Analytics>; never mount <Analytics> itself (tests/human-analytics.test.ts).
import { useEffect, useState } from "react";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { COUNT_PAGE_VIEWS, HUMAN_ACTS, HUMAN_KEY, guardCalls, openGate, underCap, type VaWindow } from "@/lib/human-visit";

const win = () => window as unknown as VaWindow;
const tab = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export function HumanAnalytics({ beforeSend }: { beforeSend?: (event: BeforeSendEvent) => BeforeSendEvent | null }) {
  // In the first render, before any component's effect can call track().
  const [human, setHuman] = useState(() => {
    if (typeof window !== "undefined") guardCalls(win());
    return false;
  });

  useEffect(() => {
    const start = () => {
      stop();
      try {
        tab()?.setItem(HUMAN_KEY, "1");
      } catch {
        /* storage full or blocked: the next page waits for its own first act */
      }
      setHuman(true);
    };
    const onAct = (e: Event) => {
      if (e.isTrusted) start();
    };
    const stop = () => HUMAN_ACTS.forEach((a) => window.removeEventListener(a, onAct, true));
    let known = false;
    try {
      known = tab()?.getItem(HUMAN_KEY) === "1";
    } catch {
      /* storage blocked */
    }
    if (known) start();
    else HUMAN_ACTS.forEach((a) => window.addEventListener(a, onAct, { capture: true, passive: true }));
    return stop;
  }, []);

  // Runs after <Analytics>'s own effect, so beforeSend is already ahead of the held events.
  useEffect(() => {
    if (human) openGate(win());
  }, [human]);

  if (!human) return null;
  return (
    <Analytics
      beforeSend={(event) => {
        if (event.type === "pageview" && !COUNT_PAGE_VIEWS) return null;
        const out = beforeSend ? beforeSend(event) : event;
        return out && underCap(tab()) ? out : null;
      }}
    />
  );
}
