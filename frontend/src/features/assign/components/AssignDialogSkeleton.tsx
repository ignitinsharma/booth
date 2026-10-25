import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonField } from "@/components/skeleton/SkeletonField";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";

export function AssignDialogSkeleton() {
  return (
    <SkeletonRegion label="Loading booths and people" className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_50dvh] gap-4 p-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-6 lg:p-6">
      <div className="min-h-0 overflow-hidden pr-1">
        <div className="flex flex-col gap-6">
          <SkeletonField labelClassName="h-4 w-14" />
          <div className="grid grid-cols-1 gap-4">
            <SkeletonField labelClassName="h-4 w-12" />
            <SkeletonField labelClassName="h-4 w-14" />
          </div>
          <div className="flex flex-col gap-2">
            <SkeletonLine className="h-4 w-32" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="h-8 w-36 rounded-lg" />
              <Skeleton className="h-8 w-32 rounded-lg" />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <SkeletonLine className="h-4 w-full" />
            <SkeletonLine className="h-4 w-3/4" />
          </div>
        </div>
      </div>
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-page" aria-hidden="true">
        <div className="shrink-0 border-b border-border bg-surface p-3 lg:p-4">
          <div className="mb-3 flex items-center gap-2">
            <SkeletonLine className="h-6 w-16" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-12 rounded-full" />
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-48 rounded-full" />
            </div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden p-3 lg:p-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] justify-items-center gap-2">
            {Array.from({ length: 96 }, (_, i) => <SkeletonCircle key={i} className="size-11" />)}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface p-3 lg:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-8 w-36 rounded-lg" />
            <Skeleton className="h-8 w-14 rounded-lg" />
          </div>
          <div className="flex flex-wrap gap-3">
            {[0, 1, 2, 3].map((i) => <SkeletonLine key={i} className="h-3 w-24" />)}
          </div>
        </div>
      </section>
    </SkeletonRegion>
  );
}
