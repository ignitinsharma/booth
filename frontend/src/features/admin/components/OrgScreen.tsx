"use client";
import { ChartNoAxesCombined, CircleCheck, CloudOff, MapPin, MapPinOff, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonCard, StatTileSkeleton } from "@/components/shared/LoadingSkeletons";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrg } from "../hooks/useOrg";
import { OrgStaffingCard } from "./OrgStaffingCard";
import { OrgStructureCard } from "./OrgStructureCard";

function OrgSkeleton() {
  return (
    <div role="region" aria-busy="true" aria-label="Organisation overview" className="flex flex-col gap-6">
      <p role="status" className="sr-only">Loading organisation overview</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <StatTileSkeleton key={i} />)}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <SkeletonCard contentClassName="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-28" />
            <div className="flex items-center justify-between gap-4 py-2.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          </div>
          <div className="border-t border-border pt-4"><Skeleton className="h-3 w-4/5" /></div>
        </SkeletonCard>
        <SkeletonCard contentClassName="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-28 max-w-full" />
                <Skeleton className="h-6 w-10" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-10 w-44 max-w-full rounded-lg" />
          </div>
        </SkeletonCard>
      </div>
    </div>
  );
}

export function OrgScreen() {
  const o = useOrg();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Your team and booth coverage at a glance" title="Organisation" />

      {o.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin if you need to change the organisation." />
      ) : o.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load the organisation" message={o.error} action={<Button variant="outline" onClick={o.retry}>Try again</Button>} />
      ) : o.isLoading || !o.totals ? (
        <OrgSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Booths" value={o.totals.booths} icon={MapPin} iconStyle="primary" href="/booths" />
            <StatTile label="Covered booths" value={o.totals.covered_booths} icon={CircleCheck} iconStyle="primary" />
            <StatTile label="Uncovered booths" value={o.totals.uncovered_booths} icon={MapPinOff} iconStyle="primary" href="/booths?filter=Uncovered" />
            <StatTile label="Coverage" value={o.totals.coverage_percent === null ? "—" : `${o.totals.coverage_percent}%`}
              icon={ChartNoAxesCombined} iconStyle="primary" hint={o.totals.coverage_percent === null ? "Add booths to begin tracking coverage" : undefined} />
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <OrgStructureCard mode={o.isTenant ? "tenant" : "legacy"} o={o} />
            <OrgStaffingCard totals={o.totals} />
          </div>
        </>
      )}
    </div>
  );
}
