"use client";
// Page-to-page clicks that feel faster, on the real URLs (owner, 2026-11-23: "very, very fast to use ... clicking all the
// tabs"; the sister sites' NavBoost, cut down for a site whose every page is a server render). One delegated listener for the
// whole site, nothing per link, nothing in the server HTML:
//  1. Intent prefetch: the page a visitor is opening starts loading on touch-down or mouse-down, about a tenth of a second
//     before the click lands, and a header menu link on a 120 ms hover. A full prefetch, so the click reuses it: one render for
//     one click, as before. Never a viewport prefetch and never an idle warm-up (components/Link.tsx keeps those off for cost:
//     every prefetch here is a billed render), and nothing on Save-Data.
//  2. Feedback inside the tap: `html[data-nav]` draws a thin line along the top edge (globals.css) from the click until the
//     new page is in, so a tap never looks ignored.
// Links out (/go, /out, /api), paid links, downloads, new-tab links and other hosts are left alone.
import { usePathname, useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect, useRef } from "react";

const SKIP = /^\/(go|out|api|embed|widgets|_next)(\/|$)/;

/** The same-origin page path an anchor would open in this tab, or null (pure: tests/nav-boost.test.ts). */
export function boostTarget(a: { href: string; target?: string | null; download?: boolean; rel?: string | null }, here: { origin: string; pathname: string; search: string }): string | null {
  let u: URL;
  try { u = new URL(a.href, here.origin); } catch { return null; }
  if (u.origin !== here.origin) return null;
  if (a.download || (a.target && a.target !== "_self")) return null;
  if (/\bsponsored\b/.test(a.rel ?? "")) return null;
  if (SKIP.test(u.pathname)) return null;
  if (u.pathname === here.pathname && u.search === here.search) return null; // the same page, or a #hash on it
  return u.pathname + u.search;
}

export function NavBoost() {
  const router = useRouter();
  const pathname = usePathname();
  const seen = useRef(new Set<string>());

  // The new page is in: the line goes away.
  useEffect(() => {
    delete document.documentElement.dataset.nav;
  }, [pathname]);

  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const anchor = (e: Event) => (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    const target = (a: HTMLAnchorElement | null): string | null =>
      a ? boostTarget({ href: a.getAttribute("href") ?? "", target: a.target, download: a.hasAttribute("download"), rel: a.rel }, window.location) : null;
    const fetchIt = (to: string | null) => {
      if (saver || !to || seen.current.has(to)) return;
      seen.current.add(to);
      try { router.prefetch(to, { kind: PrefetchKind.FULL }); } catch { /* the click still navigates */ }
    };
    let hover: number | undefined;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const a = anchor(e);
      if (a && !a.hasAttribute("data-qv")) fetchIt(target(a)); // a tile's tap can open the quick view instead
    };
    const over = (e: Event) => {
      const a = anchor(e);
      window.clearTimeout(hover);
      if (a?.closest("header")) hover = window.setTimeout(() => fetchIt(target(a)), 120);
    };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = anchor(e);
      if (!a || a.hasAttribute("data-qv") || !target(a)) return;
      document.documentElement.dataset.nav = "1";
      window.setTimeout(() => { delete document.documentElement.dataset.nav; }, 8000);
    };
    document.addEventListener("pointerdown", down, { passive: true });
    document.addEventListener("mouseover", over, { passive: true });
    document.addEventListener("click", click);
    return () => {
      window.clearTimeout(hover);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("mouseover", over);
      document.removeEventListener("click", click);
    };
  }, [router]);

  return <div className="nav-line" aria-hidden="true" />;
}
