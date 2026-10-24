import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"div"> & {
  size?: "default" | "sm";
};

export function SkeletonCard({ className, size = "sm", children, ...props }: Props) {
  return (
    <Card size={size} aria-hidden="true" className={cn("gap-3 px-5", className)} {...props}>
      {children}
    </Card>
  );
}
