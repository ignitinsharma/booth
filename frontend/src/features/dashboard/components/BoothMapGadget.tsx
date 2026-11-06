"use client";
import { MapPin } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Gadget } from "@/components/shared/Gadget";
import { HEALTH, type Health } from "@/lib/health";
import { cn } from "@/lib/utils";
import type { Dashboard } from "../types";
import { BOOTH_MAP_STATUS, BoothTile } from "./BoothTile";

type Booth = Dashboard["booth_map"][number];
type Props = { booths: Booth[]; counts: Dashboard["health"] };

export function BoothMapGadget({ booths, counts }: Props) {
  return (
    <Gadget title="Booth map" meta={<>Total booths <span className="font-medium text-text">{booths.length}</span></>} className="col-span-12">
      <div className="flex flex-col gap-4">
        {booths.length === 0 ? (
          <EmptyState icon={MapPin} title="No booths yet" message="Booths will appear here once added." size="compact" variant="inline" />
        ) : (
          <div className="flex flex-wrap gap-2" aria-label="Booths by health">
            {booths.map((booth) => <BoothTile key={booth.id} booth={booth} />)}
          </div>
        )}
        <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Booth health legend">
          {(Object.keys(HEALTH) as Health[]).map((status) => (
            <li key={status} className="flex items-center gap-1.5 text-xs text-text-subtle">
              <span className={cn("size-3 rounded", BOOTH_MAP_STATUS[status].surface)} aria-hidden />
              {HEALTH[status].label} <span className="font-semibold tabular-nums text-text">({counts[status]})</span>
            </li>
          ))}
        </ul>
      </div>
    </Gadget>
  );
}
