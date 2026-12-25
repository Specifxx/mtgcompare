"use client";

import { useEffect, useRef } from "react";

// Google's own in-page button, laid exactly over our "Continue with Google" link (owner, 2026-12-25: it "always takes a couple milliseconds
// longer to load than the other features … it needs to be the same size"). The link is in the page with the others from the first paint and
// already works (the redirect sign-in), so nothing pops in, and a visitor whose browser blocks Google's script can still sign in. Google
// draws its button in a frame of its own, 40px high and at most 400px wide: it is drawn to our width and scaled to our 44px. Its frame is told
// the page is light: on a dark page a browser otherwise paints the frame's white square behind the pill.

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: "popup"; auto_select?: boolean; itp_support?: boolean; context?: string }): void;
          renderButton(el: HTMLElement, o: Record<string, unknown>): void;
        };
      };
    };
  }
}

// hl=en: the button says what our link says, whatever the browser's language.
const GSI_SRC = "https://accounts.google.com/gsi/client?hl=en";
const HEIGHT = 44;

export function GoogleLayer({ clientId, onCredential, onReady }: { clientId: string; onCredential: (token: string) => void; onReady: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const calls = useRef({ onCredential, onReady });
  calls.current = { onCredential, onReady };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    let shown = 0;
    const draw = () => {
      if (!live || !window.google) return;
      const width = el.parentElement?.clientWidth || 320;
      const scale = Math.max(HEIGHT / 40, width / 400);
      el.style.width = `${Math.ceil(width / scale)}px`;
      el.style.transform = `translate(-50%, -50%) scale(${scale})`;
      // Shown only once Google's frame has drawn itself; until then our link is what the visitor sees and taps.
      const seen = new MutationObserver(() => {
        const frame = el.querySelector("iframe");
        if (!frame) return;
        seen.disconnect();
        frame.style.colorScheme = "light";
        frame.addEventListener("load", () => {
          shown = window.setTimeout(() => {
            if (!live) return;
            el.style.visibility = "visible";
            calls.current.onReady();
          }, 120);
        }, { once: true });
      });
      seen.observe(el, { childList: true, subtree: true });
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: "popup",
        itp_support: true,
        context: "signin",
        callback: (r) => { if (r.credential) calls.current.onCredential(r.credential); },
      });
      window.google.accounts.id.renderButton(el, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "center", width: Math.min(400, Math.ceil(width / scale)) });
    };
    if (window.google) draw();
    else {
      const s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.onload = draw;
      document.head.appendChild(s);
    }
    return () => {
      live = false;
      window.clearTimeout(shown);
    };
  }, [clientId]);

  return <span ref={ref} className="absolute left-1/2 top-1/2 block" style={{ height: 40, visibility: "hidden", colorScheme: "light" }} />;
}
