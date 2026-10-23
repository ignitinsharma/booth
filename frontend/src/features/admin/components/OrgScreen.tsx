"use client";
import { ChartNoAxesCombined, CircleCheck, CloudOff, MapPin, MapPinOff, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrg } from "../hooks/useOrg";
import { OrgStructureCard } from "./OrgStructureCard";

function OrgSkeleton() {
  return (
    <div aria-busy aria-label="Loading organisation" className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-48 rounded-lg" />
      </div>
    </div>
  );
}

export function OrgScreen() {
  const o = useOrg();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Three levels, nothing else" title="Organisation" />

      {o.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin if you need to change the organisation." />
      ) : o.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load the organisation" message={o.error} action={<Button variant="outline" onClick={o.retry}>Try again</Button>} />
      ) : o.isLoading || !o.totals ? (
        <OrgSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Booths" value={o.totals.booths} icon={MapPin} href="/booths" />
            <StatTile label="Covered booths" value={o.totals.covered_booths} icon={CircleCheck} />
            <StatTile label="Uncovered booths" value={o.totals.uncovered_booths} icon={MapPinOff} href="/booths?filter=Uncovered" />
            <StatTile label="Coverage" value={o.totals.coverage_percent === null ? "—" : `${o.totals.coverage_percent}%`}
              icon={ChartNoAxesCombined} hint={o.totals.coverage_percent === null ? "Add booths to begin tracking coverage" : undefined} />
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <OrgStructureCard mode={o.isTenant ? "tenant" : "legacy"} o={o} />

            <Card>
              <CardHeader>
                <CardTitle>How the model works</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm text-text-subtle">
                <p>
                  A person and a booth are linked by an assignment, and a person can hold as many assignments as needed. Booth number is unique
                  within a constituency and is the identifier used everywhere.
                </p>
                <p>Leaders see the booths of the constituencies they are given on the People page. Field people see only the booths they are assigned to.</p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
