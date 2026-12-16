export type PackPick = { slug: string; name: string; packs: number; cents: number };

// Keep only price points where the number of packs improves. The client receives
// a handful of products even in regions with hundreds of listings.
export function packSteps(rows: PackPick[]): PackPick[] {
  const sorted = rows.filter(r => Number.isSafeInteger(r.packs) && r.packs > 0 && Number.isSafeInteger(r.cents) && r.cents > 0)
    .sort((a, b) => a.cents - b.cents || b.packs - a.packs || a.slug.localeCompare(b.slug));
  const steps: PackPick[] = [];
  for (const row of sorted) {
    if (!steps.length || row.packs > steps[steps.length - 1].packs) steps.push(row);
  }
  return steps;
}

export function budgetCents(input: string) {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function affordable(steps: PackPick[], limit: number) {
  return steps.filter(row => row.cents <= limit).pop();
}

// packSteps removes only products dominated by an equally cheap or cheaper
// product with at least as many packs. The first qualifying step is optimal.
export function minimumPackCost(steps: readonly PackPick[], input: string) {
  const raw = input.trim();
  if (!/^[1-9][0-9]{0,3}$/.test(raw)) return null;
  const target = Number(raw);
  return { target, product: steps.find(p => p.packs >= target) };
}
