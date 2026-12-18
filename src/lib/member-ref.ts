// A member's own invite code on shared links (2026-12-18, "Copy link to share" with the member's code; DECISIONS.md).
// The code is the member's RiftCompare account id, the same one the giveaway's invite link carries
// (RiftCompare lib/giveaway-server.ts inviteUrl `/giveaway?ref=<id>`). It is cached in this browser whenever the giveaway API
// answers with an inviteUrl (GiveawayEnter's giveawayCall), so the Share button adds it without a call of its own.
// A friend who lands on ANY page with ?ref= keeps it (ShareArrival), and it counts only when they make an account, confirm their
// email and enter (RiftCompare decides): clicks never earn anything, and no marketplace click is ever rewarded.
export const MY_REF_KEY = "gw_me_ref_v1";
export const FRIEND_REF_KEY = "gw_ref_v1";
const CODE = /^[A-Za-z0-9_-]{6,40}$/;

export function refFromInviteUrl(inviteUrl: unknown): string | null {
  if (typeof inviteUrl !== "string") return null;
  try {
    const r = new URL(inviteUrl).searchParams.get("ref");
    return r && CODE.test(r) ? r : null;
  } catch {
    return null;
  }
}

export function validRef(r: string | null | undefined): string | null {
  return r && CODE.test(r) ? r : null;
}

/** The share link with the member's code, or unchanged when there is none. */
export function withRef(url: string, ref: string | null): string {
  if (!ref) return url;
  const u = new URL(url);
  u.searchParams.set("ref", ref);
  return u.toString();
}

export function myRef(): string | null {
  try {
    return validRef(localStorage.getItem(MY_REF_KEY));
  } catch {
    return null;
  }
}

export function rememberMyRef(inviteUrl: unknown, signedIn: boolean): void {
  try {
    const r = refFromInviteUrl(inviteUrl);
    if (r) localStorage.setItem(MY_REF_KEY, r);
    else if (!signedIn) localStorage.removeItem(MY_REF_KEY);
  } catch {}
}
