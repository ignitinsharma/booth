import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder for the booth chip picker while scoped booth options load. */
export function BoothSelectionSkeleton({ label = "Loading available booths" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="flex flex-col gap-3">
      <Skeleton className="h-4 w-32" aria-hidden="true" />
      <div className="flex flex-wrap gap-2" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="size-11 rounded-full" />)}
      </div>
      <Skeleton className="h-3 w-24" aria-hidden="true" />
    </div>
  );
}

/** Placeholder with the same height as a person or booth select. */
export function RecipientSelectSkeleton({ label }: { label: string }) {
  return <Skeleton role="status" aria-label={label} aria-busy="true" className="h-10 w-full rounded-lg" />;
}
