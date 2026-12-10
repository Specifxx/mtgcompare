// Paced eBay runs (2026-12-10, Fable's day-after check of the 9 Dec quota move): size each run by the Pacific clock, not by
// which cron fired. GitHub starts these scheduled runs 12 to 15 hours late or not at all, so a fixed share per cron string
// (45/15/25/15%) lost every late or missing run's calls: on Pacific 9 Dec DexCompare spent 1,417 of 4,800 and MTG Compare
// 1,718 of 4,200. Now a run may spend up to a target line (the daily cap times the share of the Pacific day gone, plus a
// lookahead) minus what today has already used: a late run catches up, a missed one costs nothing, and the reserved daily
// counter (ImportDb.reserve) still enforces the cap itself.
import { BUDGET_TZ } from "./ebay-store";

/** Hours since midnight in the budget time zone (0 to 24). A daylight-saving day is treated as 24 hours. */
export function budgetDayElapsedHours(ms: number, tz: string = BUDGET_TZ): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  return Math.min(24, Math.max(0, get("hour") + get("minute") / 60));
}

export const PACE_LOOKAHEAD_HOURS = 6;
/** The most one run may spend (a full run of about 2,500 searches fits the 90-minute timeout). */
export const PACE_MAX_RUN = 2400;

export interface PaceInput {
  daily: number;
  usedToday: number;
  nowMs: number;
  lookaheadHours?: number;
  maxRun?: number;
}

/** The day's target line now: daily x min(1, (elapsed + lookahead) / 24), rounded up. */
export function paceTarget(p: Pick<PaceInput, "daily" | "nowMs" | "lookaheadHours">): number {
  const look = p.lookaheadHours ?? PACE_LOOKAHEAD_HOURS;
  const share = Math.min(1, (budgetDayElapsedHours(p.nowMs) + Math.max(0, look)) / 24);
  return Math.ceil(Math.max(0, p.daily) * share);
}

/** What this run may spend: the target line less what today has used, between 0 and maxRun. */
export function pacedRunCap(p: PaceInput): number {
  const left = paceTarget(p) - Math.max(0, p.usedToday);
  return Math.max(0, Math.min(p.maxRun ?? PACE_MAX_RUN, left, Math.max(0, p.daily - Math.max(0, p.usedToday))));
}
