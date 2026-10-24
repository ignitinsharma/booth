import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** The shared announcement card shape used by staff and field workers. */
export function AnnouncementCardSkeleton({ field = false }: { field?: boolean }) {
  return (
    <Card aria-hidden="true" className="gap-3 px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-48 max-w-full" />
          <Skeleton className="h-3 w-32 max-w-full" />
        </div>
        <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
      </div>
      <div className="space-y-2 py-1">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="flex min-h-8 items-center gap-3 border-t border-border/60 pt-3">
        {!field && <Skeleton className="h-2 w-28 rounded-full" />}
        <Skeleton className={field ? "ml-auto h-8 w-28 rounded-lg" : "h-3 w-32"} />
      </div>
    </Card>
  );
}

export function AnnouncementCardSkeletons({ field = false, count = 3, label = "Loading announcements" }: {
  field?: boolean;
  count?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="flex flex-col gap-4">
      {Array.from({ length: count }, (_, i) => <AnnouncementCardSkeleton key={i} field={field} />)}
    </div>
  );
}
