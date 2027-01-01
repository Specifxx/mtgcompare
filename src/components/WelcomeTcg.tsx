"use client";
// The new-visitor pop-up, test nv1 (lib/welcome-tcg.ts has the rules and the owner's words): a small card with three sealed products at
// TCGplayer's own price and one "Shop on TCGplayer" button. Both arms pass the same checks at the same moment and are counted there
// (xpSeen); only "on" draws the card. Event `welcome` {k: shown|click|close|left, v: phone|desk}; its clicks are buy_click placement
// `welcome-tcg`.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl, tcgplayerSearchUrl } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import { getTcgPool, type TcgPoolTile } from "@/lib/ebay-takeover";
import { parseRegion } from "@/lib/ebay-context";
import { thumb } from "@/lib/images";
import { liftOver } from "@/lib/last-looked";
import { claimPromptSlot, promptSlotHolder } from "@/lib/prompt-slot";
import { RV_KEY } from "@/lib/return-visit";
import type { Region } from "@/lib/regions";
import { readSeen } from "@/lib/suggest-panel";
import { track } from "@/lib/track";
import { visitorBusy, watchTyping } from "@/lib/visitor-busy";
import { WELCOME_BOX, WELCOME_ID, WELCOME_MET, WELCOME_PAGES, WELCOME_PHONE_MAX_W, isNewVisitor, overlaps, welcomeBox, welcomeDue, welcomePathAllowed, welcomePicks } from "@/lib/welcome-tcg";
import { xpArm, xpSeen } from "@/lib/xp";
import { NoPopupsForPremium } from "@/components/premium/NoPopupsForPremium";
import { CaseTag } from "./CaseTag";
import { savedRegion } from "./EbayTakeover";
import { OutboundLink } from "./OutboundLink";

const isPhone = () => window.innerWidth <= WELCOME_PHONE_MAX_W;
const rest = () => (isPhone() ? WELCOME_BOX.phoneRest : WELCOME_BOX.rest);

function say(k: string): void {
  try {
    track("welcome", { k, v: isPhone() ? "phone" : "desk" });
  } catch {
    /* analytics never gets in the way */
  }
}

/** Something else has the visitor's attention: an open dialog or another of the site's own prompts. */
function interrupted(self: HTMLElement | null): boolean {
  return [...document.querySelectorAll<HTMLElement>('dialog[open], [role="dialog"], [data-rate-card], [data-signin-corner], [data-return-nudge]')].some((d) => {
    if (d === self || d.closest('[aria-hidden="true"], [inert], [hidden]')) return false;
    const r = d.getBoundingClientRect();
    const s = getComputedStyle(d);
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth && s.visibility !== "hidden" && Number(s.opacity) > 0;
  });
}

/** How far the card rises to clear the bar at the foot of the screen (the phone's bottom menu). */
function footLift(self: HTMLElement | null): number {
  const vh = window.innerHeight;
  const x = isPhone() ? window.innerWidth / 2 : window.innerWidth - WELCOME_BOX.rest - WELCOME_BOX.w / 2;
  let top: number | null = null;
  for (const y of [vh - 6, vh - 40]) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (self?.contains(el) || el.closest(".llk")) continue;
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos !== "fixed" && pos !== "sticky") continue;
        const r = n.getBoundingClientRect();
        if (r.bottom >= vh - 48 && r.height > 0 && r.height < vh / 2) top = top == null ? r.top : Math.min(top, r.top);
        break;
      }
    }
  }
  return liftOver(vh, top, rest());
}

/** One of the page's own buy buttons would be under the card: those links earn more than this one. */
function onBuyButton(self: HTMLElement | null, lift: number): boolean {
  const box = welcomeBox(window.innerWidth, window.innerHeight, lift, self?.offsetHeight || WELCOME_BOX.h);
  return [...document.querySelectorAll<HTMLElement>('a[target="_blank"]')].some((a) => {
    if (self?.contains(a) || a.closest(".llk")) return false;
    const r = a.getBoundingClientRect();
    if (r.width < 52 || r.height < 30 || !overlaps(box, r)) return false;
    const s = getComputedStyle(a);
    return s.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor);
  });
}

const settled = () => document.documentElement.getAttribute("data-geo") !== "pending";

function Card() {
  const path = usePathname() || "/";
  const [open, setOpen] = useState<{ path: string; region: Region; picks: TcgPoolTile[] } | null>(null);
  const [lift, setLift] = useState(0);
  const [aside, setAside] = useState(false);
  const card = useRef<HTMLElement>(null);
  const counted = useRef<string | null>(null);

  useEffect(() => {
    // Another page was opened: it has been seen and passed over.
    setOpen((o) => {
      if (o && o.path !== path) say("left");
      return o && o.path !== path ? null : o;
    });
    let page = 1;
    try {
      if (counted.current !== path) {
        counted.current = path;
        sessionStorage.setItem(WELCOME_PAGES, String((Number(sessionStorage.getItem(WELCOME_PAGES)) || 0) + 1));
      }
      page = Number(sessionStorage.getItem(WELCOME_PAGES)) || 1;
      if (localStorage.getItem(WELCOME_MET)) return;
    } catch {
      return; // it could not remember that it showed
    }
    if (!welcomePathAllowed(path) || !xpArm(WELCOME_ID)) return;
    watchTyping();
    const look = () => {
      try {
        if (!settled() || document.visibilityState !== "visible") return;
        if (!welcomeDue({ page, phone: isPhone(), scrolled: window.scrollY / Math.max(1, window.innerHeight) })) return;
        if (!isNewVisitor(localStorage.getItem(RV_KEY), new Date()) || promptSlotHolder()) return;
        const picks = welcomePicks(getTcgPool(), readSeen());
        const up = footLift(null);
        if (!picks.length || visitorBusy() || interrupted(null) || onBuyButton(null, up)) return;
        window.clearInterval(iv);
        localStorage.setItem(WELCOME_MET, "1");
        xpSeen(WELCOME_ID);
        if (xpArm(WELCOME_ID) !== "on" || !claimPromptSlot("welcome-tcg")) return;
        setLift(up);
        setAside(false);
        setOpen({ path, region: parseRegion(path.split("/")[1]) ?? savedRegion() ?? "us", picks });
        say("shown");
      } catch {
        window.clearInterval(iv);
      }
    };
    const iv = window.setInterval(look, 600);
    return () => window.clearInterval(iv);
  }, [path]);

  // While it is open it steps aside for typing, a dialog or a buy button scrolled under it.
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const up = footLift(card.current);
      setLift(up);
      setAside(visitorBusy() || interrupted(card.current) || onBuyButton(card.current, up));
    };
    const ask = () => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      say("close");
      setOpen(null);
    };
    const iv = window.setInterval(ask, 500);
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    window.addEventListener("keydown", esc);
    return () => {
      window.clearInterval(iv);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!open || open.path !== path) return null;
  const { region, picks } = open;
  // The link opens its tab first, then the card goes.
  const clicked = () => {
    say("click");
    window.setTimeout(() => setOpen(null), 300);
  };
  const link = (href: string, title: string, className: string, children: React.ReactNode) => (
    <OutboundLink href={href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="welcome-tcg" title={title} className={className}>
      {children}
    </OutboundLink>
  );

  return (
    <aside
      ref={card}
      role="dialog"
      aria-modal="false"
      aria-label="Ad: Magic sealed on TCGplayer"
      data-welcome-tcg={aside ? "aside" : "shown"}
      className={`fixed left-2 right-2 z-40 rounded-2xl border border-line bg-surface p-4 text-ink shadow-2xl transition-opacity duration-200 motion-reduce:transition-none md:left-auto md:right-4 md:w-[372px] ${aside ? "invisible opacity-0" : ""}`}
      style={{ bottom: `calc(${rest() + lift}px + env(safe-area-inset-bottom))` }}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={() => {
          say("close");
          setOpen(null);
        }}
        className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full text-ink hover:bg-raised"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <p className="flex items-center gap-2 pr-10 text-base font-bold leading-6">
        <span className="ad-pill">Ad</span> Magic sealed on TCGplayer
      </p>
      <p className="mt-0.5 pr-8 text-sm leading-5 text-muted">Latest TCGplayer prices, before postage.</p>
      <div onClickCapture={(e) => (e.target as Element).closest("a") && clicked()}>
        <ul role="list" className="mt-3 grid grid-cols-3 gap-2">
          {picks.map((t) => (
            <li key={t.slug} className="min-w-0">
              {link(
                tcgplayerAffiliateUrl(t.url, region, "welcome-tcg"),
                `${t.name} on TCGplayer`,
                "block rounded-xl border border-line p-1.5 hover:bg-raised",
                <>
                  <span className="plate relative block h-20 w-full overflow-hidden rounded-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(t.imageUrl, 200) ?? t.imageUrl} alt={t.name} width={96} height={80} decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-contain p-1" />
                    <CaseTag name={t.name} />
                  </span>
                  <span className="mt-1.5 line-clamp-3 h-12 text-xs leading-4">{t.name}</span>
                  <b className="tabular mt-1 block truncate text-sm leading-5">{tcgAdPrice(t.priceCents, region)}</b>
                </>,
              )}
            </li>
          ))}
        </ul>
        {link(tcgplayerSearchUrl("", region, "welcome-tcg"), "Shop Magic sealed on TCGplayer (opens a new tab)", "btn-primary mt-3 flex min-h-11 w-full items-center justify-center text-base font-bold", "Shop on TCGplayer")}
      </div>
    </aside>
  );
}

/** Never for Premium members (owner, 2026-12-13): see NoPopupsForPremium. */
export function WelcomeTcg() {
  return (
    <NoPopupsForPremium>
      <Card />
    </NoPopupsForPremium>
  );
}
