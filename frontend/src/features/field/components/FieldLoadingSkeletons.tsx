import { SkeletonCard, StatTileSkeleton } from "@/components/shared/LoadingSkeletons";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function TaskCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex min-h-16 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 w-32 max-w-full" />
        </div>
        <Skeleton className="h-3 w-16" />
      </div>
      <Skeleton className="h-3 w-16 shrink-0" />
    </div>
  );
}

function BoothProgressSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-1.5 w-full rounded-full" />
      <div className="flex justify-between">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}

export function FieldHomeSkeleton() {
  return (
    <div role="status" aria-label="Loading home" aria-busy="true" className="flex flex-col gap-4">
      <div aria-hidden="true" className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-52" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <Card aria-hidden="true" className="gap-2 border-l-2 border-l-border px-5">
        <div className="flex justify-between gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="h-4 w-48 max-w-full" />
        <Skeleton className="h-3 w-full" />
      </Card>
      <section className="flex flex-col gap-3">
        <div aria-hidden="true" className="flex justify-between gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-4 w-28" />
        </div>
        <TaskCardSkeleton />
        <TaskCardSkeleton />
      </section>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTileSkeleton />
        <StatTileSkeleton />
        <StatTileSkeleton />
      </div>
      <section className="flex flex-col gap-2">
        <Skeleton aria-hidden="true" className="h-5 w-28" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <BoothProgressSkeleton />
          <BoothProgressSkeleton />
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <Skeleton aria-hidden="true" className="h-5 w-24" />
        <Card aria-hidden="true" className="flex h-36 items-end gap-2 p-4">
          {["h-8", "h-12", "h-16", "h-10", "h-20", "h-14", "h-6"].map((height, i) => (
            <Skeleton key={i} className={`${height} flex-1`} />
          ))}
        </Card>
      </section>
    </div>
  );
}

export function FieldBoothsSkeleton() {
  return (
    <div role="status" aria-label="Loading booths" aria-busy="true" className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Card key={i} aria-hidden="true" className="h-full gap-3 px-5">
          <div className="flex justify-between gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-16" />
          </div>
          <Skeleton className="h-3 w-36" />
          <div className="space-y-2">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-8" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
          <Skeleton className="mt-auto h-11 w-full rounded-lg" />
        </Card>
      ))}
    </div>
  );
}

export function FieldTasksSkeleton() {
  return (
    <div role="status" aria-label="Loading tasks" aria-busy="true" className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight text-text">My tasks</h1>
      <div aria-hidden="true" className="flex flex-wrap gap-2">
        <Skeleton className="h-7 w-20 rounded-lg" />
        <Skeleton className="h-7 w-20 rounded-lg" />
        <Skeleton className="h-7 w-24 rounded-lg" />
      </div>
      <section className="flex flex-col gap-2">
        <div aria-hidden="true" className="flex justify-between gap-2">
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="h-3 w-28" />
        </div>
        <TaskCardSkeleton />
        <TaskCardSkeleton />
        <TaskCardSkeleton />
      </section>
    </div>
  );
}

export function FieldTaskDetailSkeleton({ back }: { back?: React.ReactNode }) {
  return (
    <div role="status" aria-label="Loading task" aria-busy="true" className="flex flex-col gap-4">
      {back}
      <Card aria-hidden="true" className="gap-3 px-5">
        <div className="flex justify-between gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-3 w-44" />
        <div className="space-y-2 border-t border-border pt-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </Card>
      <Card aria-hidden="true" className="gap-3 px-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </Card>
      <Skeleton aria-hidden="true" className="h-12 w-full rounded-lg" />
      <SkeletonCard contentClassName="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </SkeletonCard>
    </div>
  );
}

export function FieldMeSkeleton() {
  return (
    <div role="status" aria-label="Loading your activity" aria-busy="true" className="flex flex-col gap-4">
      <Card aria-hidden="true" className="flex-row items-center gap-3 px-4">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-28" />
        </div>
      </Card>
      <div aria-hidden="true" className="grid grid-cols-4 divide-x divide-border rounded-lg border border-border bg-surface">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 px-3 py-3">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-6 w-8" />
          </div>
        ))}
      </div>
      <SkeletonCard contentClassName="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-4 w-16 shrink-0" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </SkeletonCard>
      <Card aria-hidden="true">
        <CardHeader className="flex flex-row justify-between gap-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-5 w-16" />
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </CardContent>
      </Card>
    </div>
  );
}
