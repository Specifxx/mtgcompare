import { currentGiveaway, giveawayState } from "@/lib/giveaway";

/**
 * The home pages' giveaway: one small sign at the hero's top right (owner, 2026-12-28: "just like a very small section on the top right of
 * the hero"; it replaces the band of 2026-11-22). Open: the prize. Closed, with no round to come: the winner. Between rounds: nothing. The
 * page's CDN copy can outlive the close by a day; /giveaway then says so.
 */
export function GiveawaySign() {
  const state = giveawayState();
  if (state === "upcoming") return null;
  const text = state === "open" ? `Giveaway: ${currentGiveaway().prizeShort}` : "Giveaway: see who won";
  return (
    <a href="/giveaway?utm_source=home&utm_medium=sign&utm_campaign=giveaway" className="gw-sign">
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 7 7.5 6.500 7.500 4.700 7.500 2.500 11 2.500 12 7zM12 7c2 0 4.500-.5 4.500-2.300C16.500 2.500 13 2.500 12 7z" />
      </svg>
      <span>{text}</span>
    </a>
  );
}
