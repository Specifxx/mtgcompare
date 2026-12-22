"use client";

import { useEffect } from "react";
import { installPartnerRef } from "@/lib/partner-ref";
import { installEbayBonusTagger } from "@/lib/ebay-bonus-tag";
import { readStored } from "@/lib/premium-member";

// The partner programme (riftcompare.com/partners, 2026-12-17): a visitor who arrived on a partner's ?via=<code>
// link is counted on RiftCompare, and their store links carry the partner's sub-id marker. See lib/partner-ref.ts.
export function PartnerRef() {
  useEffect(() => installPartnerRef("mtg"), []);
  // The eBay purchase bonus (2026-12-22): a signed-in giveaway entrant's eBay links carry their account's mark. Off for everyone but
  // eBay's reviewer until eBay approves it (RiftCompare src/lib/ebay-bonus.ts). No request: the giveaway page hands the mark over.
  useEffect(() => installEbayBonusTagger(() => readStored() !== null), []);
  return null;
}
