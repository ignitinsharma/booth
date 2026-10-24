import { cn } from "@/lib/utils";
import { SkeletonCircle } from "./SkeletonCircle";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  count?: number;
  className?: string;
  rowClassName?: string;
  compact?: boolean;
};

export function SkeletonList({ count = 6, className, rowClassName, compact }: Props) {
  return (
    <div className={cn("flex flex-col gap-2", className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("flex items-start gap-3 rounded-md px-3 py-3", compact && "py-2", rowClassName)}>
          <SkeletonCircle className="size-8" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <SkeletonLine className="h-3.5 w-2/3" />
              <SkeletonLine className="h-3 w-10 shrink-0" />
            </div>
            <SkeletonLine className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
