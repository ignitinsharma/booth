import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Mirrors the compact stat cards used on overview pages. */
export function StatTileSkeleton() {
  return (
    <Card size="sm" aria-hidden="true" className="flex-row items-center gap-4 px-5">
      <span className="flex size-8 shrink-0 items-center justify-center">
        <Skeleton className="size-5" />
      </span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-3 w-24" />
      </div>
    </Card>
  );
}

/** A bordered card with a title placeholder and content in the page's own layout. */
export function SkeletonCard({ children, className, contentClassName }: {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <Card aria-hidden="true" className={className}>
      <CardHeader><Skeleton className="h-5 w-24" /></CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}

/** A responsive row that takes the same column template as its loaded list. */
export function SkeletonRow({ columns, cellCount = 6 }: { columns: string; cellCount?: number }) {
  return (
    <div className={cn("min-h-12 px-3 py-3", columns)}>
      <Skeleton className="h-5 w-36 max-w-full" />
      <div className="flex flex-wrap gap-3 md:contents">
        {Array.from({ length: cellCount }, (_, i) => <Skeleton key={i} className="h-4 w-12" />)}
      </div>
    </div>
  );
}

/** A report-style data surface whose rows follow the loaded table geometry. */
export function SkeletonTable({ columns, rows = 6, cellCount = 6 }: {
  columns: string;
  rows?: number;
  cellCount?: number;
}) {
  return (
    <Card size="sm" aria-hidden="true">
      <CardContent className="flex flex-col gap-2 px-2">
        <div className="hidden h-8 items-center gap-4 px-3 md:flex">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        {Array.from({ length: rows }, (_, i) => <SkeletonRow key={i} columns={columns} cellCount={cellCount} />)}
      </CardContent>
    </Card>
  );
}
