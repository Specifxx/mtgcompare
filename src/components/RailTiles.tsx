"use client";
// The side rails' TCGplayer tiles (lib/data.ts `railTcgplayerTiles`: sealed, most popular first), handed down from the layout (or the
// landing page, or SiteAds' /api/ad-tiles read) to the phone TCGplayer strip that InlineAds draws under the rails' width (owner,
// 2026-12-08), so phones see the same picks in the same order as the rails. Null where no provider sits above.
import { createContext, useContext, type ReactNode } from "react";
import type { TcgplayerTile } from "@/lib/data";

const Ctx = createContext<TcgplayerTile[] | null>(null);

export function RailTilesProvider({ tiles, children }: { tiles: TcgplayerTile[]; children: ReactNode }) {
  return <Ctx.Provider value={tiles}>{children}</Ctx.Provider>;
}

export function useRailTiles(): TcgplayerTile[] | null {
  return useContext(Ctx);
}
