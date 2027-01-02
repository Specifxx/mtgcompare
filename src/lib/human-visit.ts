// WEB ANALYTICS ONLY FOR PEOPLE WHO DO SOMETHING (owner, 2027-01-02: "I cant sustain this amount of cost"; "we also need to avoid
// whats happening to tcgprice in the future"). Vercel bills every page view and event (about US$30 a million). On 1 January 2027 a
// fleet running real Chrome, with no bot name and no webdriver flag, opened some 200,000 TCG Prices card pages: 840,000 paid events,
// US$25 in a day. 73,000 of its sampled visits loaded a page; 177 ever moved a mouse, scrolled, tapped or pressed a key. That is the
// one thing that told them from people, so nothing is sent until the visitor does one of those. What happened before it
// is held in the page and sent then, and the next pages of the tab count at once.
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

// ONLY BUY CLICKS ARE COUNTED (owner, 2027-01-02: "remove all of the useless analytics across all of our websites so that it's only
// the buy-click events"). They were under 2% of what Vercel billed. Every other track() call in the code is dropped here, in the
// browser, before it is sent, so it costs nothing. `buy_product` is the same click with the product named (DexCompare, OP Compare):
// it decides which products get an eBay search first.
export const KEEP_EVENTS: readonly string[] = ["buy_click", "buy_product"];
/** Page views are billed too. true counts people who did something again (HUMAN_ACTS). */
export const COUNT_PAGE_VIEWS: boolean = false;

type Call = unknown[];
type Va = (...call: Call) => void;
export interface VaWindow {
  va?: Va;
  vaq?: Call[];
  vaGate?: () => void;
}

/** May this call to Vercel's `window.va` go out? Commands that are neither an event nor a page view (beforeSend) always may. */
export function keepCall(call: Call): boolean {
  if (call[0] === "pageview") return COUNT_PAGE_VIEWS;
  if (call[0] !== "event") return true;
  return KEEP_EVENTS.includes(String((call[1] as { name?: unknown } | undefined)?.name));
}

/**
 * Stand in front of Vercel's `window.va`, whoever sets it and whenever: a call that is not kept is dropped, a kept event made before
 * the first act is held, and everything else goes on to Vercel's function, or to its queue until its script has loaded.
 */
export function guardCalls(w: VaWindow): void {
  if (w.vaGate) return;
  let real = w.va;
  let open = false;
  let held: Call[] = [];
  const pass = (call: Call) => {
    if (real) real(...call);
    else (w.vaq = w.vaq ?? []).push(call);
  };
  const gate: Va = (...call) => {
    if (!keepCall(call)) return;
    if (open || call[0] !== "event") pass(call);
    else if (held.length < MAX_HELD) held.push(call);
  };
  // What a page's own inline queue collected before this ran goes through the gate too.
  const early = w.vaq?.splice(0) ?? [];
  Object.defineProperty(w, "va", {
    configurable: true,
    get: () => gate,
    set: (f: Va | undefined) => {
      if (f !== gate) real = f;
    },
  });
  w.vaGate = () => {
    open = true;
    const calls = held;
    held = [];
    calls.forEach(pass);
  };
  early.forEach((call) => gate(...Array.from(call)));
}

/** The visitor is a person: send what was held, and hold nothing from now on. */
export function openGate(w: VaWindow): void {
  w.vaGate?.();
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
