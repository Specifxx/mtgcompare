"use client";

import { useEffect } from "react";
import { installPartnerRef } from "@/lib/partner-ref";

// The partner programme (riftcompare.com/partners, 2026-12-17): a visitor who arrived on a partner's ?via=<code>
// link is counted on RiftCompare, and their store links carry the partner's sub-id marker. See lib/partner-ref.ts.
export function PartnerRef() {
  useEffect(() => installPartnerRef("mtg"), []);
  return null;
}
