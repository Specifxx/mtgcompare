// Stores we listed and then removed (not banned: see blocked-stores.ts for those). Their old store pages 301 to the
// region's store list, so a removed store's URL never 404s (URL freeze, owner 2026-11-17). Key -> the market it was in.
//
// - (none). L'Atelier TCG was removed 2026-12-14 under link-or-leave and re-listed 2026-12-17 when the owner retired
//   that rule.
export const RETIRED_STORES: Readonly<Record<string, string>> = {};

/** The market a removed store was listed in, or null. */
export function retiredStoreMarket(key: string): string | null {
  return Object.prototype.hasOwnProperty.call(RETIRED_STORES, key) ? RETIRED_STORES[key] : null;
}
