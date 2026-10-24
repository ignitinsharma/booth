"use client";
import { ChartNoAxesCombined, CircleCheck, CloudOff, MapPin, MapPinOff, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonStatGrid } from "@/components/skeleton/SkeletonStatGrid";
import { useOrg } from "../hooks/useOrg";
import { OrgStaffingCard } from "./OrgStaffingCard";
import { OrgStructureCard } from "./OrgStructureCard";

function OrgSkeleton() {
  return (
    <SkeletonRegion label="Loading organisation" className="flex flex-col gap-6">
      <SkeletonStatGrid />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <SkeletonCard className="min-h-80 gap-4 px-5 py-5">
          <SkeletonLine className="h-5 w-32" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <SkeletonLine className="h-3 w-20" />
                <SkeletonLine className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <SkeletonLine className="h-3 w-2/3" />
        </SkeletonCard>
        <SkeletonCard className="min-h-48 gap-4 px-5 py-5">
          <SkeletonLine className="h-5 w-32" />
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <SkeletonLine className="h-3 w-24" />
                <SkeletonLine className="h-3 w-10" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>
    </SkeletonRegion>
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
