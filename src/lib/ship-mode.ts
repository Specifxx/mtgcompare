// The price table's "Price" / "Price + shipping" choice, shared by the table and the best-price card, remembered in localStorage (a
// per-visitor convenience: nothing on the server reads it, so pages stay cacheable). "total" is the default; the visitor's own pick wins
// once the browser has read it.
import { useSyncExternalStore } from "react";
import type { ShipMode } from "./shipping-rank";

const KEY = "mtgc-ship-mode";
const EVENT = "ship-mode";

function read(): ShipMode {
  try {
    // Delivered price by default (owner, 2026-11-23 UX review, P1 9): "price" only for a visitor who picked it.
    return window.localStorage.getItem(KEY) === "price" ? "price" : "total";
  } catch {
    return "total";
  }
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function setShipMode(mode: ShipMode): void {
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    // private window: the choice lasts until the page is left
    memo = mode;
  }
  window.dispatchEvent(new Event(EVENT));
}

let memo: ShipMode | null = null;

/**
 * `server` is the ranking the server's HTML draws, before the browser has read the visitor's own: "price" for the price table (every
 * row's item price is in the HTML), "total", the default, for what sits in the first screen (the best-price card), so its price and
 * its shop don't change in front of the visitor once the page runs.
 */
export function useShipMode(server: ShipMode = "price"): ShipMode {
  return useSyncExternalStore(subscribe, () => memo ?? read(), () => server);
}
