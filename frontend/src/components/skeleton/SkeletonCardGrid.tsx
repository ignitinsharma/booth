import { cn } from "@/lib/utils";

type Props = {
  count?: number;
  className?: string;
  columns?: string;
  children: (index: number) => React.ReactNode;
};

export function SkeletonCardGrid({
  count = 6,
  className,
  columns = "grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3",
  children,
}: Props) {
  return (
    <div className={cn("grid", columns, className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>{children(i)}</div>
      ))}
    </div>
  );
}
