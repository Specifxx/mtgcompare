"use client";

import { MemberPlans } from "@/components/plans/MemberPlans";
import { useSoftRegion } from "@/components/RegionSuggest";
import { ReleaseReturn } from "./ReleaseWatch";

/** /premium on this site: the shared plan page, with links for the visitor's own region and what their lock was about. */
export function SitePlans({ photos }: { photos: { src: string; name: string }[] }) {
  return (
    <MemberPlans
      photos={photos}
      region={useSoftRegion()}
      views={[{ href: "/watches", label: "My watches" }]}
      extra={(member) => <ReleaseReturn member={member} />}
    />
  );
}
