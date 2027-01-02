import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolPage } from "@/components/plans/ToolPage";
import { readGold } from "@/lib/gold-file";
import { previewOf } from "@/lib/gold-tools";
import { toolById } from "@/lib/plans";
import { regionOrNotFound } from "@/lib/regions";
import { SITE_NAME, SITE_URL } from "@/lib/site";

// /<region>/premium/<tool>: the Gold and Diamond tools (owner, 2026-12-25; DECISIONS.md). The page reads one prepared file and
// sends the first rows only; a member's browser loads the rest (ToolPage). Noindex: tools, not search pages.
export const dynamic = "force-dynamic";

type Props = { params: { region: string; tool: string } };

export function generateMetadata({ params }: Props): Metadata {
  const r = regionOrNotFound(params.region);
  const t = toolById(params.tool);
  if (!t) return {};
  return {
    title: { absolute: `${t.name}: ${t.line} | ${SITE_NAME} ${r.short}` },
    description: `${t.intro} From independent stores' daily prices.`,
    robots: { index: false, follow: true },
    alternates: { canonical: `${SITE_URL}/${r.region}/premium/${t.id}` },
  };
}

export default function GoldToolPage({ params }: Props) {
  const r = regionOrNotFound(params.region);
  const t = toolById(params.tool);
  if (!t) notFound();
  const file = readGold(r.market);
  return (
    <div className="page py-6 sm:py-8">
      <ToolPage key={`${t.id}-${r.market}`} id={t.id} market={r.market} marketLabel={r.name} region={r.region} preview={file && previewOf(t.id, file)} through={file?.through ?? null} ad={<TitleAds className="mb-5" />} />
    </div>
  );
}
