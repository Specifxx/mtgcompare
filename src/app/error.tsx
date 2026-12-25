"use client";

import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { keptMain } from "@/lib/keep-page";
import { regionOfPath } from "@/lib/seo";
import { usePathname } from "next/navigation";

// The error boundary replaces the page inside the root layout, so it draws its
// own header and footer (with the region the visitor was in) to stay on-brand.
export default function Error({ reset }: { error: Error; reset: () => void }) {
  const region = regionOfPath(usePathname() || "/");
  // A script file did not arrive: the page the server sent is still good, so it stays (lib/keep-page.ts).
  const kept = keptMain();
  if (kept) {
    return (
      <>
        <Header region={region?.region ?? null} />
        <main id="main" className="flex-1" dangerouslySetInnerHTML={{ __html: kept }} />
        <Footer region={region?.region ?? null} />
      </>
    );
  }
  return (
    <>
      <Header region={region?.region ?? null} />
      <main id="main" className="page flex-1 py-24 text-center">
        <h1 className="page-title">Something went wrong.</h1>
        <p className="page-lead mx-auto mt-3">It&rsquo;s probably temporary. Try again in a moment.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={reset} className="btn-primary min-h-11 px-5">
            Try again
          </button>
          <a href={region ? `/${region.region}` : "/"} className="btn-ghost min-h-11 px-5">
            {region ? `${region.name} home` : "Home"}
          </a>
        </div>
      </main>
      <Footer region={region?.region ?? null} />
    </>
  );
}
