import { GADGET_FOOTER } from "@/components/shared/Gadget";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  width?: string;
  className?: string;
};

export function SkeletonCardFooter({ width = "w-24", className }: Props) {
  return (
    <footer className={cn(GADGET_FOOTER, className)} aria-hidden="true">
      <SkeletonLine className={cn("h-4", width)} />
    </footer>
  );
}
