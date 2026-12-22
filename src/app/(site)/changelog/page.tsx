import type { Metadata } from "next";
import Link from "@/components/Link";
import { CHANGES, changeDate } from "@/lib/changelog";
import { SITE_NAME } from "@/lib/site";

// /changelog, "What's new" (2026-12-21, Reddit feedback: readers felt their notes went unanswered). Every visible change worth a
// shopper knowing, newest first, and who asked for it when a visitor did. One file (lib/changelog.ts) feeds this page and the "You
// asked, we built it" list on /feedback. A new URL only (no existing URL or title changed); noindex, out of the sitemap.
export const metadata: Metadata = {
  title: "What's new",
  description: `What changed on ${SITE_NAME} lately, and which changes came from visitors' feedback.`,
  alternates: { canonical: "/changelog" },
  robots: { index: false, follow: true },
};

export default function ChangelogPage() {
  return (
    <div className="page max-w-3xl py-12">
      <h1 className="page-title">What&apos;s new on {SITE_NAME}</h1>
      <p className="mt-3 text-muted">
        Changes you can see, newest first. When a visitor&apos;s note led to one, it says so. Something wrong or missing?{" "}
        <Link href="/feedback" className="underline">
          Tell us
        </Link>
        .
      </p>
      <ol className="mt-8 grid gap-5">
        {CHANGES.map((c) => (
          <li key={c.date + c.what} className="border-l-2 border-line pl-4">
            <time dateTime={c.date} className="text-sm font-semibold text-muted">
              {changeDate(c.date)}
            </time>
            <p className="mt-1">{c.what}</p>
            {c.from && <p className="mt-1 text-sm text-muted">From: {c.from}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
