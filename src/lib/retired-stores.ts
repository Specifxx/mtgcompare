// Stores we listed and then removed (not banned: see blocked-stores.ts for those). Their old store pages 301 to the
// region's store list, so a removed store's URL never 404s (URL freeze, owner 2026-11-17). Key -> the market it was in.
//
// - ateliertcg (L'Atelier TCG, CA): removed 2026-12-14. It asked to be listed and agreed to link back; no link by the
//   14 Dec deadline and no reply to two reminders (link-or-leave rule, owner 2026-11-28).
export const RETIRED_STORES: Readonly<Record<string, string>> = { ateliertcg: "CA" };

/** The market a removed store was listed in, or null. */
export function retiredStoreMarket(key: string): string | null {
  return Object.prototype.hasOwnProperty.call(RETIRED_STORES, key) ? RETIRED_STORES[key] : null;
}
