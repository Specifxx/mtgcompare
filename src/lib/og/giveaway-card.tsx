// The giveaway's share card (owner, 2026-12-17: "a better thumbnail" for the Reddit and Discord link): the prize's own photo on a
// white plate, a green "FREE GIVEAWAY" badge, the prize, the closing date and "no purchase needed". It is the og:image of /giveaway
// (app/og/giveaway). Real facts only: the prize and date come from the current round (lib/giveaway.ts), nothing invented.
import { ImageResponse } from "next/og";
import { asJpeg } from "@/lib/og/jpeg";
import { BRAND, BrandHeader, INK, LINE, MUTED, OG_SIZE, ogFonts } from "@/lib/og-card";

const PLATE = 534;
const OPEN = "#147638";
const OPEN_SOFT = "#e2f5e8";

export interface GiveawayCard {
  /** The prize photo as a PNG or JPEG data URI (plateData), or null when it could not be fetched. */
  photo: string | null;
  /** "Birds of Paradise (Ravnica Remastered)" */
  prize: string;
  /** "Closes 14 Feb 2027" */
  closes: string;
}

/** The card as a JPEG (lib/og/jpeg.ts says why). It rejects when the photo cannot be drawn. */
export function giveawayCard({ photo, prize, closes }: GiveawayCard): Promise<Response> {
  const size = prize.length <= 28 ? 58 : prize.length <= 44 ? 48 : 40;
  return asJpeg(new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f6f6f3",
          backgroundImage: "radial-gradient(circle at 100% 0%, rgba(122,46,196,0.14), rgba(122,46,196,0) 45%), radial-gradient(circle at 0% 100%, rgba(20,118,56,0.14), rgba(20,118,56,0) 42%)",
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
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" width={PLATE - 40} height={PLATE - 40} style={{ width: PLATE - 40, height: PLATE - 40, objectFit: "contain" }} />
          ) : (
            <div style={{ display: "flex", fontSize: 120, fontWeight: 800, color: OPEN }}>FREE</div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", marginLeft: 44, width: 1200 - 96 - PLATE - 44 }}>
          <BrandHeader />
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", alignSelf: "flex-start", padding: "8px 24px", borderRadius: 999, background: OPEN, color: "#ffffff", fontSize: 34, fontWeight: 800, letterSpacing: 1 }}>
              FREE GIVEAWAY
            </div>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: MUTED }}>Win</div>
            <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.06, letterSpacing: -1.5, marginTop: -14 }}>{prize}</div>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: BRAND }}>{closes}</div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            {["Worldwide", "No purchase needed"].map((c) => (
              <div key={c} style={{ display: "flex", padding: "6px 18px", flexShrink: 0, borderRadius: 999, border: `2px solid ${OPEN_SOFT}`, background: OPEN_SOFT, fontSize: 21, fontWeight: 600, color: OPEN }}>
                {c}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [...ogFonts()] },
  ));
}
