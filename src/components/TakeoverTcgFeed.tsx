"use client";
// Hands this page's TCGplayer tiles to the takeover pop-up (lib/ebay-takeover.ts setTcgPool; version 4, owner 2026-12-15). Draws nothing.
import { useEffect } from "react";
import { setTcgPool, type TcgPoolTile } from "@/lib/ebay-takeover";

export function TakeoverTcgFeed({ tiles }: { tiles: TcgPoolTile[] }) {
  useEffect(() => {
    setTcgPool(tiles);
  }, [tiles]);
  return null;
}
