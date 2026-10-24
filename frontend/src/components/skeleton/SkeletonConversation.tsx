import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonCircle } from "./SkeletonCircle";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  bubbles?: number;
  className?: string;
};

export function SkeletonConversation({ bubbles = 4, className }: Props) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)} aria-hidden="true">
      <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <SkeletonLine className="h-4 w-40" />
          <SkeletonLine className="h-3 w-56" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
        {Array.from({ length: bubbles }, (_, i) => (
          <div key={i} className={cn("flex w-2/3 flex-col gap-1", i % 2 === 1 && "items-end self-end")}>
            <SkeletonLine className={cn("h-3 w-16", i % 2 === 1 && "hidden")} />
            <Skeleton className="h-12 w-full rounded-lg" />
            <SkeletonLine className="h-2.5 w-12" />
          </div>
        ))}
      </div>

      <div className="flex items-end gap-2 border-t border-border/60 p-3">
        <Skeleton className="h-12 w-full rounded-lg" />
        <SkeletonCircle className="size-12 shrink-0" />
      </div>
    </div>
  );
}
