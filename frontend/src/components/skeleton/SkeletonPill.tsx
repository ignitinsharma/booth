import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function SkeletonPill({ className, ...props }: React.ComponentProps<"div">) {
  return <Skeleton className={cn("h-5 w-16 shrink-0 rounded-sm", className)} {...props} />;
}
