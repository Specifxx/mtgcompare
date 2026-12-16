import Link from "@/components/Link";
import { pageHref } from "./Pagination";

// Keep the ordinary previous/next controls. Every range in a long, unfiltered
// catalogue is also one link away in the initial HTML, including on phones.
export function PageDirectory({ base, page, total, size }: { base: string; page: number; total: number; size: number }) {
  const pages = Math.ceil(total / size);
  if (pages <= 4) return null;
  return (
    <details className="mx-auto mt-4 max-w-3xl rounded-xl border border-line text-sm">
      <summary className="cursor-pointer px-4 py-3 font-semibold">
        Jump to any page <span className="font-normal text-muted">· {pages} pages</span>
      </summary>
      <nav aria-label="Product ranges" className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-4">
        {Array.from({ length: pages }, (_, i) => {
          const n = i + 1;
          const range = `${i * size + 1}–${Math.min(n * size, total)}`;
          const label = <><strong>Page {n}</strong><span className="text-xs text-muted">{range}</span></>;
          const cell = "flex min-h-12 flex-col items-center justify-center rounded-lg border px-1 py-2 tabular-nums";
          return n === page ? (
            <span key={n} aria-current="page" className={`${cell} border-open`}>{label}</span>
          ) : (
            <Link key={n} href={pageHref(base, n)} prefetch={false} className={`${cell} border-line hover:border-open focus-visible:outline-offset-2`}>
              {label}
            </Link>
          );
        })}
      </nav>
    </details>
  );
}
