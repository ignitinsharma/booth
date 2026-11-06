"use client";
import Link from "next/link";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HEALTH, type Health } from "@/lib/health";
import { cn } from "@/lib/utils";
import { useBoothMapTile } from "../hooks/useBoothMapTile";
import type { Dashboard } from "../types";

type Props = { booth: Dashboard["booth_map"][number] };

export const BOOTH_MAP_STATUS: Record<Health, { surface: string; text: string; hover: string }> = {
  good: { surface: "bg-booth-map-good", text: "text-booth-map-good-text", hover: "hover:bg-booth-map-good-hover" },
  attention: { surface: "bg-booth-map-attention", text: "text-booth-map-attention-text", hover: "hover:bg-booth-map-attention-hover" },
  critical: { surface: "bg-booth-map-critical", text: "text-booth-map-critical-text", hover: "hover:bg-booth-map-critical-hover" },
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
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-booth-tile text-xs font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", BOOTH_MAP_STATUS[booth.status].surface, BOOTH_MAP_STATUS[booth.status].text, BOOTH_MAP_STATUS[booth.status].hover)} />
      }>{booth.number}</TooltipTrigger>
      <TooltipContent>Booth {booth.number} · {booth.village} · Score {booth.score}</TooltipContent>
    </Tooltip>
  );
}
