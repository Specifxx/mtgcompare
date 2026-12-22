// Stores the owner has banned. Never list them, never show a price from them, never let a probe or a registry merge add
// them back. Matched on the store key OR any part of the host, so a renamed key or a custom domain in front of the same
// Shopify shop is caught too. Pure (no imports): the importer, the probes, the file store and the tests all read it.
//
// - tcgsynergy (TCG Synergy, tcgsynergy.myshopify.com, CA): owner, 2026-10-31, "it's a scam site".
// - hbtcollectables (HBT Collectables, hbtcollectables.com, AU): asked not to be linked, legal notice to the
//   owner, 2026-11-04. Not a scam; a store that does not want the traffic.
// - primepulltcg (Primepull TCG, primepulltcg.com, US): owner, 2026-12-22, "Remove and block it". Takes only Zelle, Chime,
//   Revolut, Apple Pay, Wise, bank transfer or crypto, names no address or owner, has a US$350 minimum order, and sat about
//   30% under every other US store. No buyer complaint was found: never call it a proven scam on a page.
export const BLOCKED_STORES: readonly string[] = ["tcgsynergy", "hbtcollectables", "tcgshopuk", "tcgcardshopuk", "primepulltcg"];

function squash(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** True when a store key, name, base URL or host names a banned store. */
export function isBlockedStore(...values: (string | null | undefined)[]): boolean {
  return values.some((v) => typeof v === "string" && BLOCKED_STORES.some((b) => squash(v).includes(b)));
}
