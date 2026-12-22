// The home pages' guides shelf (owner, 2026-12-20): right under the in-stock products and their one ad block, so the products still
// come first (2026-11-13) and the guides are one scroll away on every phone. Four cards with real product photos (photos.ts, never a
// drawn cover), a swipe row on phones and four across on a desktop. Plain links, server-drawn, no prefetch.
import Link from "next/link";
import { Section } from "@/components/Section";
import { guideTitleIn, type Guide } from "@/content/guides";
import { guideHref } from "@/content/guides/kit";
import { guidePhotoUrls } from "@/content/guides/photos";
import type { RegionInfo } from "@/lib/regions";

export function HomeGuides({ r, guides, className = "reveal mt-16 sm:mt-24" }: { r: RegionInfo; guides: readonly Guide[]; className?: string }) {
  if (guides.length < 2) return null;
  return (
    <Section title="Guides & price analysis" kicker="Read before you buy" href={`/${r.region}/guides`} linkLabel="All guides" className={className}>
      <ul
        role="list"
        data-home-guides=""
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4"
      >
        {guides.map((g) => {
          const photo = guidePhotoUrls(g.slug)[0] ?? null;
          const title = guideTitleIn(g, r);
          return (
            <li key={g.slug} className="flex w-[78%] shrink-0 snap-start sm:w-auto">
              <Link href={guideHref(r, g.slug)} prefetch={false} className="card lift group flex w-full flex-col overflow-hidden">
                <span className="flex aspect-[16/10] w-full items-center justify-center border-b border-line bg-raised p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo ?? `/og/guides/${g.slug}`} alt={`${title}: product photo`} loading="lazy" decoding="async" className={photo ? "h-full w-full object-contain" : "h-full w-full object-cover"} />
                </span>
                <span className="flex flex-1 flex-col p-4">
                  <span className="eyebrow">{g.kicker}</span>
                  <h3 className="mt-1.5 font-display text-base font-bold leading-snug tracking-tight group-hover:text-brand sm:text-lg">{title}</h3>
                  <span className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted">{g.description}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
