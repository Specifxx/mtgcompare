export type Release = { path: string; name: string; date: string };
export type Prices = Record<string, number | null>;
export type Snapshot = Release & { saved: number; prices: Prices };
export type Listing = [slug: string, name: string, cents: number | null];

export function isRelease(v: unknown): v is Release {
  const r = v as Release;
  return typeof r?.path === "string" && /^\/(us|ca|uk|au|nz|sg|eu)\/sets\/[a-z0-9-]+$/.test(r.path)
    && typeof r.name === "string" && typeof r.date === "string" && /^\d{4}-\d\d-\d\d$/.test(r.date) && Number.isFinite(Date.parse(r.date));
}

export function phase(date: string, now: number) {
  const age = Math.floor((now - Date.parse(date)) / 86400000);
  return age < 0 ? "Pre-release" : age < 7 ? "Release week" : "Released";
}

export function movement(before: number | null | undefined, now: number | null) {
  if (before === undefined) return "New listing";
  if (now === null) return before === null ? null : "Sold out";
  if (before === null) return "Now available";
  return now === before ? null : now - before;
}

export function readLists(key: string): Snapshot[] {
  const rows: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) throw new Error("Invalid list");
  return rows.filter((x: Snapshot) => isRelease(x) && Number.isFinite(x.saved) && x.prices && typeof x.prices === "object"
    && Object.values(x.prices).every(p => p === null || (Number.isSafeInteger(p) && p > 0)));
}

// Never store a second copy of the session credential or use a masked email as an account ID.
export async function listKey(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return "release_v1_" + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export const RETURN_KEY = "release_return_v1";
export function pendingRelease(): Release | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? "null");
    return typeof v?.expires === "number" && v.expires > Date.now() && isRelease(v) ? v : null;
  } catch { return null; }
}
