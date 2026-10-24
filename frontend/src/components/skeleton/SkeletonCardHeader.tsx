import { GADGET_HEADER } from "@/components/shared/Gadget";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  width?: string;
  className?: string;
};

export function SkeletonCardHeader({ width = "w-28", className }: Props) {
  return (
    <div className={cn(GADGET_HEADER, className)} aria-hidden="true">
      <SkeletonLine className={cn("h-5", width)} />
    </div>
  );
}
