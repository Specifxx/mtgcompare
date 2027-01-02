import Link from "@/components/Link";
import { Icon } from "@/components/Icon";
import type { SetHit } from "@/lib/card-find";

/** The sets a card search names ("151", "bloomburrow"): a link to each one's full price list, above the cards. */
export function FoundSets({ sets }: { sets: readonly SetHit[] }) {
  if (!sets.length) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {sets.map((s) => (
        <li key={s.slug}>
          <Link href={`/card-prices/${s.slug}`} prefetch={false} className="card inline-flex min-h-11 items-center gap-2 px-4 py-2 text-sm hover:border-brand">
            <b className="text-ink">{s.name}</b>
            <span className="text-muted">{s.cards === 1 ? "1 card" : `all ${s.cards.toLocaleString("en-US")} cards`}</span>
            <Icon name="arrow-right" size={14} className="text-brand" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
