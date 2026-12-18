"use client";
// Counts a visit a shared link brought (lib/share-link.ts): one Vercel event, share_visit { medium }, once per tab, when
// the address carries utm_source=share. Nothing about the visitor is stored; RiftCompare's growth report reads the totals.
import { useEffect } from "react";
import { track } from "@/lib/track";
import { FRIEND_REF_KEY, validRef } from "@/lib/member-ref";

export function ShareArrival() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      // A member's shared link carries their invite code (lib/member-ref.ts): keep it until this browser enters the giveaway.
      const ref = validRef(q.get("ref"));
      if (ref) localStorage.setItem(FRIEND_REF_KEY, ref);
      if (q.get("utm_source") !== "share" || sessionStorage.getItem("share_visit")) return;
      sessionStorage.setItem("share_visit", "1");
      track("share_visit", { medium: (q.get("utm_medium") || "page").slice(0, 20) });
    } catch {
      /* never in the way */
    }
  }, []);
  return null;
}
