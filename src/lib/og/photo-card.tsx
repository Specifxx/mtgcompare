// The product share card with the product's own photo (owner, 2026-12-09: Reddit link posts show only the title and this picture, and
// the price chart and the text card showed no product). The photo on a white plate on the left; on the right the logo, the product's
// name, the cheapest in-stock store price with that store's name, and how many stores were compared. It is the og:image of
// /<region>/p/<slug> (app/og/p/[region]/[slug]) whenever the product has a photo. Real prices only: the same in-stock store offers the
// page shows (TCGplayer, a marketplace, and Amazon or eBay never count), in the region's own currency; with no real spread the card
// shows no price at all.
//
// The photo is fetched when the card is drawn (once a day per shared product: the route is CDN-cached), with a timeout, at a
// rendition just big enough for the plate, and only kept as PNG or JPEG (satori draws nothing else). A photo that fails leaves the
// route to the cards without a photo, never a broken card.
import { ImageResponse } from "next/og";
import { asJpeg } from "@/lib/og/jpeg";
import { BRAND, BrandHeader, INK, LINE, MUTED, OG_SIZE, ogFonts } from "@/lib/og-card";

const PLATE = 534;
const OPEN = "#147638";
const OPEN_SOFT = "#e2f5e8";

/** The photo at a rendition that fills the 520-pixel plate: TCGplayer's 1000-pixel square, a Shopify file 700 pixels wide. */
export function plateUrl(url: string): string {
  if (/tcgplayer-cdn\.tcgplayer\.com\/product\//.test(url)) return url.replace(/_(in_\d+x\d+|\d+w)\.(jpg|png)$/, "_in_1000x1000.jpg");
  if (/cdn\.shopify\.com\//.test(url) || url.includes("/cdn/shop/")) {
    const u = new URL(url);
    u.searchParams.set("width", "700");
    return u.toString();
  }
  return url;
}

/** The photo as a data URI, or null: a timeout, an error, a huge file or a format satori cannot draw (WebP, AVIF, SVG). */
export async function plateData(url: string | null, timeoutMs = 6000): Promise<string | null> {
  if (url && /^data:image\/(png|jpeg);base64,/.test(url)) return url; // a fixture's own photo
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(plateUrl(url), { headers: { accept: "image/png,image/jpeg;q=0.9" }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (type !== "image/png" && type !== "image/jpeg") return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 2_500_000) return null;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export interface PhotoCard {
  /** The photo as a PNG or JPEG data URI (plateData). */
  photo: string;
  name: string;
  /** The cheapest in-stock store price, formatted in the region's currency, and that store; null draws no price. */
  best: { price: string; store: string } | null;
  /** "29 US stores compared" */
  compared: string;
  /** Small pills along the bottom; with a price, the first is the green "checked daily" one. */
  chips: string[];
}

/** The card as a JPEG (lib/og/jpeg.ts says why). It rejects when the photo cannot be drawn. */
export function photoCard({ photo, name, best, compared, chips }: PhotoCard): Promise<Response> {
  const title = cut(name, 78);
  const live = (i: number) => i === 0 && !!best;
  const size = title.length <= 30 ? 50 : title.length <= 52 ? 44 : 38;
  return asJpeg(new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f6f6f3",
          backgroundImage: "radial-gradient(circle at 100% 0%, rgba(122,46,196,0.12), rgba(122,46,196,0) 45%), radial-gradient(circle at 0% 100%, rgba(255,203,5,0.18), rgba(255,203,5,0) 40%)",
          padding: 48,
          fontFamily: "Bricolage",
          color: INK,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: PLATE,
            height: PLATE,
            flexShrink: 0,
            borderRadius: 32,
            background: "#ffffff",
            border: `2px solid ${LINE}`,
            boxShadow: "0 24px 60px -24px rgba(24,22,18,0.30)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" width={PLATE - 40} height={PLATE - 40} style={{ width: PLATE - 40, height: PLATE - 40, objectFit: "contain" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", marginLeft: 44, width: 1200 - 96 - PLATE - 44 }}>
          <BrandHeader />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5 }}>{title}</div>
            {best ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", fontSize: 24, fontWeight: 600, color: MUTED }}>Cheapest store price today</div>
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  <div style={{ display: "flex", padding: "6px 22px", borderRadius: 20, background: BRAND, color: "#ffffff", fontSize: 76, fontWeight: 800, letterSpacing: -2 }}>
                    {best.price}
                  </div>
                </div>
                <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: INK }}>at {cut(best.store, 30)}</div>
              </div>
            ) : (
              <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: MUTED }}>Every store&apos;s price, compared</div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 600, color: MUTED }}>{compared}</div>
            <div style={{ display: "flex", gap: 10 }}>
              {chips.map((c, i) => (
                <div
                  key={c}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 16px",
                    borderRadius: 999,
                    border: `2px solid ${live(i) ? OPEN_SOFT : LINE}`,
                    background: live(i) ? OPEN_SOFT : "#ffffff",
                    fontSize: 21,
                    fontWeight: 600,
                    color: live(i) ? OPEN : INK,
                  }}
                >
                  {live(i) && <div style={{ width: 8, height: 8, borderRadius: 8, background: OPEN, display: "flex" }} />}
                  {c}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [...ogFonts()] },
  ));
}
