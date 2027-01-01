"use client";

import { track } from "@/lib/track";
import { SITE_NAME, SITE_URL } from "@/lib/site";

// Google Favorites (called Preferred sources until late 2026): a reader who adds a site sees it more often, with a "Favorite" badge, in
// Top Stories, Discover, AI Overviews and AI Mode. Google's own address for the button, whole domains only. A plain link at the END of a
// guide or post: no script from Google, no pop-up, and nothing is offered in return. 2027-01-01.
export function GoogleFavorite({ className = "" }: { className?: string }) {
  return (
    <a
      href={`https://www.google.com/preferences/favorites?q=${new URL(SITE_URL).hostname}`}
      target="_blank"
      rel="noopener noreferrer nofollow"
      onClick={() => {
        try {
          track("share", { kind: "google_favorite" });
        } catch {}
      }}
      className={`chip min-h-10 ${className}`}
    >
      Add {SITE_NAME} to your Google favorites
    </a>
  );
}
