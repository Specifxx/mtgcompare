"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { isAutomatedBrowser } from "@/lib/automated-browser";

// Vercel Web Analytics, PAGE VIEWS ONLY (owner, 2026-10-25: "it says zero visitors" — it had been switched off for cost on
// 2026-10-22). Custom events stay off (src/lib/track.ts is a no-op): each one is another billed event. The query string is dropped
// from every page view so what a visitor typed into search is never sent.
// A scripted browser (navigator.webdriver, or a UA naming itself a bot) sends nothing: each event is billed, and scraper fleets
// running real Chrome were most of MTG's events (lib/automated-browser.ts). People are never filtered; links are untouched.
// Page views are sampled 1 in 3 VISITORS (owner, 2026-12-19: Vercel Web Analytics was about $1.1 a day on this site). The same visitors are
// kept on every page, so a visit stays whole; a read of Visitors and Page Views multiplies by PAGE_VIEW_SAMPLE. Custom events
// (buy_click and the rest) are never sampled here.
export const PAGE_VIEW_SAMPLE = 3;
let pvSampled: boolean | null = null;
function inPageViewSample(): boolean {
  if (pvSampled != null) return pvSampled;
  try {
    let v = window.localStorage.getItem("pv-sample3");
    if (v !== "1" && v !== "0") {
      v = Math.random() < 1 / PAGE_VIEW_SAMPLE ? "1" : "0";
      window.localStorage.setItem("pv-sample3", v);
    }
    pvSampled = v === "1";
  } catch {
    pvSampled = Math.random() < 1 / PAGE_VIEW_SAMPLE;
  }
  return pvSampled;
}

function stripQuery(event: BeforeSendEvent): BeforeSendEvent | null {
  if (isAutomatedBrowser()) return null;
  if (event.type === "pageview" && !inPageViewSample()) return null;
  try {
    const u = new URL(event.url);
    if (u.search) {
      // Keep one thing: an AI assistant's utm_source (ChatGPT adds utm_source=chatgpt.com), so Vercel → Analytics → UTM
      // shows visits from answers (2026-11-17). Nothing a visitor typed is ever sent.
      const src = u.searchParams.get("utm_source")?.toLowerCase();
      const ai = src && /^(chatgpt\.com|chatgpt|perplexity|perplexity\.ai|claude|gemini|copilot)$/.test(src) ? src : "";
      // And our own creator and social links (2026-11-18): utm_source/medium/campaign as a safe tag (letters, digits, dash,
      // underscore, 40 characters), so Vercel counts the visitors each creator or post brought. Never anything typed.
      const tag = (k: string) => (u.searchParams.get(k) ?? "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
      const keep = new URLSearchParams();
      const medium = tag("utm_medium");
      const ours = medium === "creator" || medium === "social";
      const source = ai || (ours ? tag("utm_source") : "");
      if (source) keep.set("utm_source", source);
      if (ours) keep.set("utm_medium", medium);
      const campaign = tag("utm_campaign");
      if (ours && campaign) keep.set("utm_campaign", campaign);
      const q = keep.toString();
      return { ...event, url: `${u.origin}${u.pathname}${q ? `?${q}` : ""}` };
    }
  } catch {
    /* not a URL we can parse: send as-is */
  }
  return event;
}

export function VercelPageViews() {
  return <Analytics beforeSend={stripQuery} />;
}
