// The launch alert as one slim row, where launch readers land (owner, 2027-01-01: "let's do all of these then"; DECISIONS.md): the home
// page, a guide about a coming set and that set's page. Until then the only sign-up stood on the pre-order page, which few of them open.
// Nothing from release day on (the pre-order page keeps it then, where the prices say whether the box is already in stock), and nothing
// for a set no store here lists yet.
import { LaunchAlert, type LaunchPlace } from "./LaunchAlert";
import { launchRowSet } from "@/lib/launch";
import { preorderPath } from "@/lib/preorder-guides";
import { money } from "@/lib/format";
import { usMsrpForCard } from "@/lib/rrp";
import type { RegionInfo } from "@/lib/regions";

export function LaunchAlertRow({ setCode, r, place, className }: { setCode: string | null | undefined; r: RegionInfo; place: Exclude<LaunchPlace, "preorder">; className?: string }) {
  const set = launchRowSet(setCode, place);
  if (!set || !preorderPath(r.region, set.code)) return null;
  const msrp = usMsrpForCard(r.market, "Play Booster Box", set.code);
  return (
    <LaunchAlert setCode={set.code} setName={set.name} region={r.market} regionName={r.inName} msrpCents={msrp} msrpLabel={msrp != null ? money(msrp, r.market) : null} released={false} place={place} className={className} />
  );
}
