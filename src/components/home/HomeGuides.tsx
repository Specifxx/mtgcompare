// The home pages' guides shelf (owner, 2026-12-20): right under the in-stock products and their one ad block, so the products still
// come first (2026-11-13) and the guides are one scroll away on every phone. Four cards with real product photos (photos.ts, never a
// drawn cover), a swipe row on phones and four across on a desktop. Plain links, server-drawn, no prefetch.
import { Section } from "@/components/Section";
import type { Guide } from "@/content/guides";
import { GuideTile } from "@/content/guides/kit";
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
        {guides.map((g) => (
          <li key={g.slug} className="flex w-[78%] shrink-0 snap-start sm:w-auto">
            <GuideTile r={r} guide={g} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
