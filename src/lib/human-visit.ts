// WEB ANALYTICS ONLY FOR PEOPLE WHO DO SOMETHING (owner, 2027-01-02: "I cant sustain this amount of cost"; "we also need to avoid
// whats happening to tcgprice in the future"). Vercel bills every page view and event (about US$30 a million). On 1 January 2027 a
// fleet running real Chrome, with no bot name and no webdriver flag, opened some 200,000 TCG Prices card pages: 840,000 paid events,
// US$25 in a day. 73,000 of its sampled visits loaded a page; 177 ever moved a mouse, scrolled, tapped or pressed a key. That is the
// one thing that told them from people, so nothing is sent until the visitor does one of those. What happened before it (the page
// view, where they came from) is held in the page and sent then, so a person is counted in full, and the next pages of the tab at once.
// A tab can also never send more than MAX_PER_TAB.
// For analytics only: no link, tag, price or page waits for it, and nobody is blocked. Pure helpers; the component is
// components/HumanAnalytics.tsx. THE SAME TWO FILES ON EVERY SITE.

/** What a person does and a page-loading robot does not. Not "scroll": a script's own scrollTo fires a trusted one. */
export const HUMAN_ACTS = ["pointerdown", "pointermove", "mousemove", "touchstart", "wheel", "keydown", "click"] as const;
export const HUMAN_KEY = "va-human";
export const COUNT_KEY = "va-sent";
export const MAX_PER_TAB = 300;
/** Calls held before the first act; a page that makes more is broken. */
export const MAX_HELD = 50;

type Call = unknown[];
type Va = ((...call: Call) => void) & { held?: Call[] };
export interface VaWindow {
  va?: Va;
}

/** Stand in for Vercel's `window.va` so that track() calls made before the first act are kept, not lost. */
export function holdCalls(w: VaWindow): void {
  if (w.va) return;
  const held: Call[] = [];
  const hold: Va = (...call) => {
    if (held.length < MAX_HELD) held.push(call);
  };
  hold.held = held;
  w.va = hold;
}

/** Take our stand-in away, so that Vercel's own can take its place. The held calls. */
export function takeHeld(w: VaWindow): Call[] {
  const held = w.va?.held;
  if (!held) return [];
  delete w.va;
  return held;
}

/** True while this tab may still send; counts one. Storage blocked: always true. */
export function underCap(store: Pick<Storage, "getItem" | "setItem"> | null): boolean {
  try {
    if (!store) return true;
    const n = Number(store.getItem(COUNT_KEY)) || 0;
    if (n >= MAX_PER_TAB) return false;
    store.setItem(COUNT_KEY, String(n + 1));
  } catch {
    /* storage blocked */
  }
  return true;
}
