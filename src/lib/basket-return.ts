export const BASKET_KEY = "basket_return_v1";
export const BASKET_LIMIT = 30;
type Line = { slug: string; qty: number };

export function signature(lines: Line[]) {
  return lines.map(l => l.slug + ":" + l.qty).sort().join("|");
}

// A short-lived checkout handoff in this tab. Never cache a quote or member details.
export function pendingBasket() {
  try {
    const v = JSON.parse(sessionStorage.getItem(BASKET_KEY) ?? "null");
    if (!v || typeof v.region !== "string" || !/^(au|nz|us|uk|ca|eu|sg)$/.test(v.region)
      || !Number.isFinite(v.expires) || v.expires <= Date.now() || typeof v.base !== "string"
      || !Array.isArray(v.lines) || !v.lines.length || v.lines.length > BASKET_LIMIT
      || !v.lines.every((l: Line) => typeof l?.slug === "string" && /^[a-z0-9-]+$/.test(l.slug)
        && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 20)) return null;
    return v as { region: string; base: string; lines: Line[] };
  } catch { return null; }
}

export function restoreQuantities(region: string, lines: Line[]) {
  const saved = pendingBasket();
  if (!saved || saved.region !== region || saved.base !== signature(lines)) return {};
  return Object.fromEntries(saved.lines.map(l => [l.slug, l.qty])) as Record<string, number>;
}
