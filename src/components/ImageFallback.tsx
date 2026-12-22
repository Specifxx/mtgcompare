"use client";
// No blank product photos (Bill, 2026-12-22: "easier to use and more inviting"; the live audit found dead store photos on tiles and
// product pages). One listener for the whole page: a photo that fails is tried once more after 1.5 s, then shows the site's mark on
// its plate. A photo that failed before this script ran is picked up on mount. Every <img> reserves its box, so nothing moves.
import { useEffect } from "react";

const RETRY_MS = 1500;
const MARK = "/icon-192.png";
/** Smaller than this it is a tracking pixel or a flag, not a photo. */
const MIN_PX = 24;

function handle(img: HTMLImageElement) {
  if (img.src.endsWith(MARK) || img.width < MIN_PX) return;
  if (!img.dataset.retried) {
    img.dataset.retried = "1";
    const src = img.currentSrc || img.src;
    window.setTimeout(() => {
      if (!img.isConnected) return;
      img.removeAttribute("srcset");
      img.src = src;
    }, RETRY_MS);
    return;
  }
  img.removeAttribute("srcset");
  img.src = MARK;
  img.style.objectFit = "contain";
  img.style.opacity = "0.35";
}

export function ImageFallback() {
  useEffect(() => {
    const onError = (e: Event) => {
      if (e.target instanceof HTMLImageElement) handle(e.target);
    };
    document.addEventListener("error", onError, true);
    for (const img of Array.from(document.images)) if (img.src && img.complete && img.naturalWidth === 0) handle(img);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
