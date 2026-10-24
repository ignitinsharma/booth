import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonLine } from "./SkeletonLine";

const BARS = [35, 60, 45, 80, 55, 70, 30];

export function SkeletonChart({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-32 flex-col gap-2", className)} aria-hidden="true">
      <div className="flex min-h-0 flex-1 items-end gap-2">
        {BARS.map((height, i) => (
          <Skeleton key={i} className="w-full rounded-t-sm" style={{ height: `${height}%` }} />
        ))}
      </div>
      <div className="flex gap-2">
        {BARS.map((_, i) => <SkeletonLine key={i} className="h-2.5 flex-1" />)}
      </div>
    </div>
  );
}
