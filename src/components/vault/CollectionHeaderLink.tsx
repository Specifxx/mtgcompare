"use client";

import { usePathname } from "next/navigation";

// My collection in the header, as RiftCompare has it (owner, 2027-01-02): the word where the row has room for it, its picture alone below that. A phone has the
// bottom bar's Collection tab instead (BottomNav.tsx). The same file on every card site.
export function CollectionHeaderLink({ className = "" }: { className?: string }) {
  const here = usePathname() === "/collection";
  return (
    <a
      href="/collection"
      aria-label="My collection"
      title="My collection"
      aria-current={here ? "page" : undefined}
      data-collection-link
      className={`ce-board-nav hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 text-sm font-semibold md:inline-flex ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="7" y="3" width="13" height="17" rx="2" />
        <path d="M4 7v12a2 2 0 0 0 2 2h10" />
      </svg>
      <span className="hidden min-[1440px]:inline">Collection</span>
    </a>
  );
}
