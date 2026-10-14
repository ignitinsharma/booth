import { Skeleton } from "@/components/ui/skeleton";

/** Same shapes and grid as the real dashboard, so nothing jumps when data arrives. */
export function DashboardSkeleton() {
  return (
    <div aria-busy aria-label="Loading dashboard" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-56 rounded-pill" />
        <Skeleton className="h-10 w-72 rounded-pill" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-card" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
        <Skeleton className="h-96 rounded-card md:col-span-2 xl:order-2 xl:col-span-6" />
        <Skeleton className="h-96 rounded-card xl:order-1 xl:col-span-3" />
        <Skeleton className="h-96 rounded-card xl:order-3 xl:col-span-3" />
      </div>
    </div>
  );
}
