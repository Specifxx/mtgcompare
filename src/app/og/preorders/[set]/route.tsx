import { ImageResponse } from "next/og";
import { setPhotos } from "@/lib/data";
import { asJpeg } from "@/lib/og/jpeg";
import { productPhoto } from "@/lib/og/trim";
import { BRAND, BrandHeader, INK, LINE, MUTED, OG_SIZE, ogFonts } from "@/lib/og-card";
import { preorderGuideBySlug } from "@/lib/preorder-guides";
import { setPricedIn } from "@/lib/priced-sets";
import { placed, preorderPhotoUrls, SPACE } from "@/lib/preorder-og";
import { formatRelease, isPreorderSet } from "@/lib/release";
import { REGION_LIST } from "@/lib/regions";

// /og/preorders/<set>: the pre-order page's share card (its og:image in every region), modelled on RiftCompare's
// /radiance-preorders image: the logo, an "OUT <date>" pill, the set's name, "pre-order prices" ("store prices" once the set is out),
// one line on what the page compares, the region chips and "Daily", with the set's real sealed products on the right. No price and no
// live count: Reddit, Discord and X cache a share image, so anything that changes would go stale. The date is lib/sets.ts's, the photos
// are TCGplayer's of the products in the day's data (lib/preorder-og.ts), so a new set has them the day its products do.
// Never prerendered: drawn on its first request and kept by Vercel's CDN for a day (the header below).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=86400, stale-while-revalidate=86400";
const MISSED = "public, s-maxage=60";

export async function GET(_req: Request, { params }: { params: { set: string } }) {
  const found = preorderGuideBySlug(params.set);
  // No store prices the set anywhere yet: no page, so no share card (lib/priced-sets.ts).
  if (!found || !setPricedIn(found.set.code)) return new Response("Not found", { status: 404 });
  const { set } = found;
  const urls = preorderPhotoUrls(await setPhotos(set.code).catch(() => []));
  const photos = (await Promise.all(urls.map((url) => productPhoto(url)))).flatMap((photo) => photo ?? []);
  const nameSize = set.name.length > 14 ? 64 : 84;
  return asJpeg(new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f6f6f3",
          backgroundImage:
            "radial-gradient(circle at 0% 0%, rgba(122,46,196,0.14), rgba(122,46,196,0) 45%), radial-gradient(circle at 85% 50%, rgba(255,203,5,0.30), rgba(255,203,5,0) 45%)",
          fontFamily: "Bricolage",
          color: INK,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 660, padding: "56px 0 56px 64px" }}>
          <BrandHeader />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                padding: "8px 18px",
                borderRadius: 999,
                background: "rgba(122,46,196,0.10)",
                border: `2px solid ${BRAND}`,
                color: BRAND,
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: 2,
              }}
            >
              {`OUT ${formatRelease(set.releaseDate).toUpperCase()}`}
            </div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 20 }}>
              {/* "Nauctis: The Sunken Realm" breaks after its colon, not before its last word. */}
              {set.name.split(/(?<=:) /).map((line) => (
                <span key={line} style={{ fontSize: nameSize, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>{line}</span>
              ))}
              <span style={{ fontSize: 54, fontWeight: 800, color: BRAND, letterSpacing: -2, lineHeight: 1.15 }}>{isPreorderSet(set.code) ? "pre-order prices" : "store prices"}</span>
            </div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 28, fontWeight: 600, color: MUTED, lineHeight: 1.3 }}>
              Booster boxes, Collector boxes and bundles at every store we track, side by side.
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {REGION_LIST.map((r) => (
              <div key={r.region} style={{ display: "flex", padding: "6px 14px", borderRadius: 999, border: `2px solid ${LINE}`, background: "#ffffff", fontSize: 22, fontWeight: 600 }}>
                {r.short}
              </div>
            ))}
            <div style={{ display: "flex", marginLeft: 6, color: BRAND, fontSize: 24, fontWeight: 800 }}>Daily</div>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", ...SPACE }}>
          {placed(photos).map((p) => (
            <div key={p.layer} style={{ display: "flex", position: "absolute", left: p.left, top: p.top, width: p.width, height: p.height, transform: `rotate(${p.turn}deg)` }}>
              {/* The shadow is three plain steps: a blurred one takes half a second to draw, and there is one a product. */}
              {[12, 8, 4].map((down) => (
                <div key={down} style={{ position: "absolute", left: down / 2, top: down, width: p.width - down, height: p.height, borderRadius: 14, background: "rgba(24,22,18,0.08)" }} />
              ))}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt="" width={p.width} height={p.height} style={{ borderRadius: 14 }} />
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      // The words alone, because no photo came, are held a minute, never a day: the next request asks for the photos again.
      headers: { "cache-control": "public, max-age=0", "Vercel-CDN-Cache-Control": photos.length ? CDN : MISSED },
      fonts: ogFonts(),
    },
  ));
}
