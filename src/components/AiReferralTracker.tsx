"use client";
// AI-assistant referrals (as RiftCompare and DexCompare, DECISIONS.md 2026-12-13): once per session, a visit from ChatGPT, Perplexity, Claude,
// Gemini, Copilot, Meta AI and the like (referrer, or ChatGPT's utm_source=chatgpt.com) is sent as the custom event "ai_referral"
// with the assistant and the landing path, so the weekly report can say WHICH pages the assistants cite. Vercel's referrer list
// already counts the visits; this adds the page. Nothing is stored beyond sessionStorage. Renders nothing.
import { useEffect } from "react";
import { track } from "@vercel/analytics";
import { aiSourceOf } from "@/lib/ai-referral";

export function AiReferralTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("ai_source")) return;
      const src = aiSourceOf(document.referrer, new URLSearchParams(location.search).get("utm_source"));
      if (!src) return;
      sessionStorage.setItem("ai_source", src);
      track("ai_referral", { assistant: src, page: location.pathname.slice(0, 80) });
    } catch {
      // storage blocked: count nothing
    }
  }, []);
  return null;
}
