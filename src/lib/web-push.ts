// WEB PUSH: "Notify me" with no account and no email (2026-12-22, ported from DexCompare; DECISIONS.md "Web push"). This site stores
// nothing: the browser's subscription goes to RiftCompare's shared push service, which sends at most one notification a day from this
// site's /push-feed.json. Opt-in only on a click, never an automatic prompt; the same button turns it off. The public key and the
// topics the service sends come from the service itself, so the button stays hidden until the service supports this site.
export const PUSH_SERVICE = "https://riftcompare.com/api/sister-push";
export const PUSH_SITE = "mtg";
export type PushTopic = "restock" | "preorders";
export const PUSH_TOPICS: readonly PushTopic[] = ["restock", "preorders"];

/** Pure: the service's public key when it sends this topic for this site, else null. */
export function pushKeyFor(config: unknown, topic: PushTopic): string | null {
  const c = config as { key?: unknown; sites?: Record<string, unknown> } | null;
  const topics = c?.sites?.[PUSH_SITE];
  return typeof c?.key === "string" && c.key && Array.isArray(topics) && topics.includes(topic) ? c.key : null;
}

/** Browser: the applicationServerKey for pushManager.subscribe. */
export function urlBase64ToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
