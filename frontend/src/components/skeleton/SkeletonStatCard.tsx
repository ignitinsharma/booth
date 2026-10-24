import { cn } from "@/lib/utils";
import { SkeletonCard } from "./SkeletonCard";
import { SkeletonIcon } from "./SkeletonIcon";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  className?: string;
  iconVariant?: "bare" | "subtle";
};

export function SkeletonStatCard({ className, iconVariant = "subtle" }: Props) {
  return (
    <SkeletonCard className={cn("flex-row items-center gap-4 px-5", className)}>
      <SkeletonIcon variant={iconVariant} />
      <div className="flex flex-col gap-2">
        <SkeletonLine className="h-7 w-12" />
        <SkeletonLine className="h-3 w-24" />
      </div>
    </SkeletonCard>
  );
}
