"use client";
import { ChartNoAxesCombined, CircleCheck, CloudOff, MapPin, MapPinOff, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonStatGrid } from "@/components/skeleton/SkeletonStatGrid";
import { useOrg } from "../hooks/useOrg";
import { OrgStaffingCard } from "./OrgStaffingCard";
import { OrgStructureCard } from "./OrgStructureCard";

const ORG_CARD_GRID = "grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2";

function OrgSkeleton() {
  return (
    <SkeletonRegion label="Loading organisation" className="flex flex-col gap-6">
      <SkeletonStatGrid />
      <div className={ORG_CARD_GRID}>
        <SkeletonCard className="h-full gap-4 px-5 py-5">
          <SkeletonLine className="h-5 w-24" />
          <div className="flex flex-1 flex-col gap-5">
            <div className="flex flex-col gap-2">
              <SkeletonLine className="h-3 w-28" />
              <SkeletonLine className="h-4 w-40" />
            </div>

            <div className="flex flex-col gap-2">
              <SkeletonLine className="h-3 w-24" />
              <div className="divide-y divide-border/60">
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center justify-between gap-4 py-2.5">
                    <SkeletonLine className="h-3.5 w-32 max-w-full" />
                    <SkeletonPill className="h-5 w-14 rounded-full" />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <SkeletonLine className="h-3 w-32" />
              <SkeletonLine className="h-10 w-full rounded-lg" />
            </div>

            <div className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
              <SkeletonLine className="h-3 w-full" />
              <SkeletonLine className="h-3 w-2/3" />
            </div>
          </div>
        </SkeletonCard>

        <SkeletonCard className="h-full gap-4 px-5 py-5">
          <SkeletonLine className="h-5 w-24" />
          <div className="flex flex-1 flex-col gap-6">
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <SkeletonLine className="h-3 w-24" />
                  <SkeletonLine className="h-6 w-10" />
                </div>
              ))}
            </div>

            <div className="mt-auto border-t border-border pt-4">
              <SkeletonLine className="h-4 w-24" />
              <div className="mt-3 flex flex-col gap-3">
                <SkeletonLine className="h-3 w-full" />
                <SkeletonLine className="h-3 w-2/3" />
                <SkeletonPill className="h-10 w-48" />
              </div>
            </div>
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

          <div className={ORG_CARD_GRID}>
            <OrgStructureCard mode={o.isTenant ? "tenant" : "legacy"} o={o} />
            <OrgStaffingCard totals={o.totals} />
          </div>
        </>
      )}
    </div>
  );
}
