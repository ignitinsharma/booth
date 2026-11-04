"use client";
import Link from "next/link";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HEALTH, type Health } from "@/lib/health";
import { cn } from "@/lib/utils";
import { useBoothMapTile } from "../hooks/useBoothMapTile";
import type { Dashboard } from "../types";

type Props = { booth: Dashboard["booth_map"][number] };

export const BOOTH_MAP_TILE: Record<Health, string> = {
  good: "border-success bg-success text-text-inverse",
  attention: "border-warning bg-warning text-text",
  critical: "border-booth-map-critical bg-booth-map-critical text-text-inverse",
};

export function BoothTile({ booth }: Props) {
  const touch = useBoothMapTile();
  return (
    <Tooltip open={touch.open} onOpenChange={touch.setOpen}>
      <TooltipTrigger render={
        <Link href={`/booths/${booth.id}`} prefetch={false}
          aria-label={`Booth ${booth.number}, ${booth.village}, score ${booth.score}, ${HEALTH[booth.status].label}`}
          onPointerDown={touch.onPointerDown} onPointerUp={touch.onPointerUp}
          onPointerCancel={touch.onPointerCancel} onClick={touch.onClick}
          onContextMenu={(event) => event.preventDefault()}
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", BOOTH_MAP_TILE[booth.status])} />
      }>{booth.number}</TooltipTrigger>
      <TooltipContent>Booth {booth.number} · {booth.village} · Score {booth.score}</TooltipContent>
    </Tooltip>
  );
}
