import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  variant?: "input" | "textarea" | "choice";
  className?: string;
  labelClassName?: string;
  controlClassName?: string;
};

export function SkeletonField({ variant = "input", className, labelClassName, controlClassName }: Props) {
  return (
    <div className={cn("flex flex-col gap-2", className)} aria-hidden="true">
      <SkeletonLine className={cn("h-3 w-24", labelClassName)} />
      {variant === "textarea" ? (
        <Skeleton className={cn("h-24 w-full rounded-md", controlClassName)} />
      ) : variant === "choice" ? (
        <div className={cn("flex flex-wrap gap-1.5", controlClassName)}>
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-20 rounded-md" />)}
        </div>
      ) : (
        <Skeleton className={cn("h-10 w-full rounded-lg", controlClassName)} />
      )}
    </div>
  );
}
