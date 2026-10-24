import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  variant?: "bare" | "subtle";
};

export function SkeletonIcon({ className, variant = "subtle" }: Props) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        variant === "subtle" ? "size-11 rounded-md bg-neutral-subtle" : "size-8",
        className
      )}
    >
      <Skeleton className="size-5" />
    </span>
  );
}
