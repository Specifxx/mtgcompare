"use client";
// The Premium part of a product list's filters (owner, 2026-12-03): a floor on "% under the median" and saved views, on the bar of the
// set, type and deals pages (GridControls) and in the browse page's own filters (BrowseGrid). A free visitor sees each control with a
// padlock; what a press does, and that a floor counts for members only, is the list's to enforce.
import type { SavedView } from "@/lib/feature-lock";
import { FLOORS } from "@/lib/grid-sort";
import { LockGlyph } from "./LockedHint";

export function PremiumChips({ locked, floor, onFloor, onSave }: { locked: boolean; floor: number; onFloor: (pct: number) => void; onSave: () => void }) {
  // Room for the lock icons is reserved before the membership loads, so the grid stays put.
  return (
    <>
      {FLOORS.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={floor === n}
          aria-label={`${n}% or more under the median${locked ? ", a Premium filter" : ""}`}
          onClick={() => onFloor(n)}
          className={`chip min-h-10 min-w-[11.25rem] whitespace-nowrap ${floor === n ? "chip-on" : ""}`}
        >
          {locked && <LockGlyph />}{n}%+ under median
        </button>
      ))}
      <button type="button" className="chip min-h-10 min-w-[9rem] whitespace-nowrap" aria-label={`Save this view${locked ? ", a Premium feature" : ""}`} onClick={onSave}>
        {locked && <LockGlyph />}Save this view
      </button>
    </>
  );
}

export function SavedViewChips({ views, onOpen, onRemove }: { views: SavedView[]; onOpen: (v: SavedView) => void; onRemove: (v: SavedView) => void }) {
  return (
    <>
      {views.map((v) => (
        <span key={v.hash} className="inline-flex items-center">
          <button type="button" className="chip min-h-10 whitespace-nowrap" onClick={() => onOpen(v)}>
            {v.name}
          </button>
          <button type="button" className="px-1 text-sm font-semibold text-muted hover:text-ink" aria-label={`Remove saved view ${v.name}`} onClick={() => onRemove(v)}>
            ✕
          </button>
        </span>
      ))}
    </>
  );
}
