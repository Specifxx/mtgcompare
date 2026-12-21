// Colour theme (owner, 2026-10-24): dark by default for a visitor who has not chosen, light or dark by their own saved choice
// (localStorage `mc-theme`, set by components/ThemeToggle.tsx). Decided in the visitor's browser before first paint by
// THEME_BOOT_SCRIPT, never on the server: every page is one CDN copy for everyone, so no page reads a cookie or header.
// globals.css keys the dark palette on `:root:not([data-theme="light"])`, so a page without JavaScript is dark too.

export type Theme = "light" | "dark";
export const THEME_KEY = "mc-theme";
export const DEFAULT_THEME: Theme = "dark";

/** The theme a saved value means: "light" or "dark" as saved, anything else (nothing saved, junk) the default. */
export function themeFrom(saved: string | null | undefined): Theme {
  return saved === "light" || saved === "dark" ? saved : DEFAULT_THEME;
}

// th1, the default-theme A/B (lib/xp.ts, 19 Dec - 1 Jan): the test kit's boot script (which layout.tsx runs BEFORE this one) marks
// <html data-xp-th1="dark|light"> while the test runs. A browser with no saved theme the first time it meets the test is marked
// TH1_IN and opens in its arm's theme; a saved choice (before or during the test) always wins; after the test, the default again.
export const TH1_IN = "xp-th1-in";

/** The theme the boot script applies. Pure; kept in step with THEME_BOOT_SCRIPT by tests/theme.test.ts. */
export function bootTheme(saved: string | null | undefined, arm: string | null | undefined, inTest: boolean): Theme {
  if (saved === "light" || saved === "dark") return saved;
  return inTest && (arm === "light" || arm === "dark") ? arm : DEFAULT_THEME;
}

// Inline, dependency-free, never throws (storage can be blocked). Kept in step with bootTheme() by tests/theme.test.ts.
export const THEME_BOOT_SCRIPT = `(function(){var e=document.documentElement,t="${DEFAULT_THEME}";try{var a=e.getAttribute("data-xp-th1"),s=localStorage.getItem("${THEME_KEY}");if(s==="light"||s==="dark")t=s;else{if(a&&!localStorage.getItem("${TH1_IN}"))localStorage.setItem("${TH1_IN}","1");if((a==="light"||a==="dark")&&localStorage.getItem("${TH1_IN}")==="1")t=a}}catch(x){}e.setAttribute("data-theme",t)})();`;
