import { Skeleton } from "@/components/ui/skeleton";

/** Same shape as the gadget grid, so nothing jumps when data arrives. */
export function DashboardSkeleton() {
  return (
    <div aria-busy aria-label="Loading dashboard" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-12 h-24 rounded-lg" />
        <Skeleton className="col-span-12 h-80 rounded-lg md:col-span-6 xl:col-span-4" />
        <Skeleton className="col-span-12 h-80 rounded-lg md:col-span-6 xl:col-span-8" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="col-span-12 h-64 rounded-lg md:col-span-6 xl:col-span-4" />)}
      </div>
    </div>
  );
}
