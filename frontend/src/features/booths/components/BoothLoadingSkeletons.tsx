import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { SkeletonCard } from "@/components/shared/LoadingSkeletons";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BoothTab } from "../hooks/useBoothDetail";

/** Keeps the same title, assignment, and divided work summary as a loaded booth card. */
export function BoothCardSkeleton() {
  return (
    <Card aria-hidden="true" className="h-full gap-3 px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-40 max-w-full" />
        </div>
        <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
      </div>
      <Skeleton className="h-5 w-32 max-w-full" />
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <Skeleton className="h-3 w-36 max-w-full" />
        <Skeleton className="h-3 w-12 shrink-0" />
      </div>
    </Card>
  );
}

function BoothOverviewSkeleton() {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <SkeletonCard contentClassName="divide-y divide-border/60">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-2.5">
            <Skeleton className="h-4 w-28 max-w-1/2" />
            <Skeleton className="h-4 w-20 max-w-1/2" />
          </div>
        ))}
      </SkeletonCard>
      <SkeletonCard contentClassName="flex flex-col gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-between gap-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-8" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        ))}
        <Skeleton className="h-3 w-56 max-w-full" />
      </SkeletonCard>
    </div>
  );
}

function BoothRowsSkeleton() {
  return (
    <Card size="sm" aria-hidden="true">
      <CardContent className="px-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex min-h-12 items-center justify-between gap-4 px-3 py-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-36 max-w-full" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function BoothDetailSkeleton({ tab }: { tab: BoothTab }) {
  return (
    <div aria-busy="true" aria-label="Loading booth" role="status" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumbs />
        <div aria-hidden="true" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-10 w-32" />
              <Skeleton className="h-10 w-28" />
            </div>
          </div>
          <div className="flex gap-4 overflow-hidden border-b border-border py-3">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-4 w-16 shrink-0" />)}
          </div>
        </div>
      </div>
      {tab === "overview" ? <BoothOverviewSkeleton /> : tab === "activity" ? (
        <Card aria-hidden="true">
          <CardContent className="space-y-5">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-48 max-w-full" />
                  <Skeleton className="h-3 w-32 max-w-full" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : <BoothRowsSkeleton />}
    </div>
  );
}
