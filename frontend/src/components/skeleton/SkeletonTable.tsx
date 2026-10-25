import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "./SkeletonLine";

type Props = {
  columns: string;
  rows?: number;
  stats?: number;
  className?: string;
  rowClassName?: string;
  firstBarClassName?: string;
  statBarClassName?: string;
  header?: React.ReactNode;
  first?: React.ReactNode;
  rowsOnly?: boolean;
};

export function SkeletonTable({
  columns,
  rows = 6,
  stats = 6,
  className,
  rowClassName,
  firstBarClassName,
  statBarClassName,
  header,
  first,
  rowsOnly = false,
}: Props) {
  const rowSkeletons = Array.from({ length: rows }, (_, i) => (
    <div key={i} className={cn("min-h-12 px-3 py-3", columns, rowClassName)}>
      {first ?? <SkeletonLine className={cn("h-5 w-36 max-w-full", firstBarClassName)} />}
      <div className="flex flex-wrap gap-3 md:contents">
        {Array.from({ length: stats }, (_, j) => (
          <SkeletonLine key={j} className={cn("h-4 w-12", statBarClassName)} />
        ))}
      </div>
    </div>
  ));

  if (rowsOnly) {
    return <div aria-hidden="true" className={cn("flex flex-col gap-2", className)}>{rowSkeletons}</div>;
  }

  return (
    <Card size="sm" aria-hidden="true">
      <CardContent className={cn("flex flex-col gap-2 px-2", className)}>
        {header ?? (
          <div className="hidden h-8 items-center gap-4 px-3 md:flex">
            <SkeletonLine className="h-3 w-24" />
            <SkeletonLine className="h-3 w-16" />
          </div>
        )}
        {rowSkeletons}
      </CardContent>
    </Card>
  );
}
