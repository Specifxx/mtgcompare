// The release calendar as one timeline by month (owner, 2027-01-02, after CardWatch's product releases). Pure.
import type { MtgSet } from "./sets";

export interface TimelineMonth {
  /** The anchor: "february-2027". */
  id: string;
  /** "February 2027" */
  label: string;
  sets: MtgSet[];
}

/** Sets under their release months, soonest first, whatever order they come in. */
export function timelineMonths(sets: readonly MtgSet[]): TimelineMonth[] {
  const out: TimelineMonth[] = [];
  for (const set of [...sets].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))) {
    const label = new Date(`${set.releaseDate}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    const last = out[out.length - 1];
    if (last?.label === label) last.sets.push(set);
    else out.push({ id: label.toLowerCase().replace(" ", "-"), label, sets: [set] });
  }
  return out;
}

/** Whole days from `today` to `date` (both YYYY-MM-DD), never under 0. */
export const daysUntil = (date: string, today: string): number => Math.max(0, Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000));
