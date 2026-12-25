import { readGold } from "@/lib/gold-file";
import { previewOf } from "@/lib/gold-tools";
import { PremiumPeek } from "./PremiumPeek";

/** The home page's look inside Premium for one region: today's first rows of three Gold tools (nothing without a file). */
export function HomePeek({ region, market }: { region: string; market: string }) {
  const file = readGold(market);
  if (!file) return null;
  // The little price lines are left out: three tools' worth is weight a home page does not need.
  const views = (["movers", "vanishing-stock", "price-gaps"] as const).map((id) => {
    const view = previewOf(id, file);
    return { id, view: { ...view, rows: view.rows.map(({ spark: _spark, ...r }) => r) } };
  });
  return <PremiumPeek views={views} region={region} />;
}
