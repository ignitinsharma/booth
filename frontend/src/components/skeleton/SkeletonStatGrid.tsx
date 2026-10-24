import { cn } from "@/lib/utils";
import { SkeletonStatCard } from "./SkeletonStatCard";

type Props = {
  count?: number;
  className?: string;
  columns?: string;
  iconVariant?: "bare" | "subtle";
};

export function SkeletonStatGrid({
  count = 4,
  className,
  columns = "grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4",
  iconVariant = "subtle",
}: Props) {
  return (
    <div className={cn("grid", columns, className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonStatCard key={i} iconVariant={iconVariant} />
      ))}
    </div>
  );
}
