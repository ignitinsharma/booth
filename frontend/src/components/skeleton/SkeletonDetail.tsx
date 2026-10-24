import { cn } from "@/lib/utils";
import { SkeletonCard } from "./SkeletonCard";
import { SkeletonLine } from "./SkeletonLine";
import { SkeletonStatGrid } from "./SkeletonStatGrid";

type Props = {
  cards?: number;
  rows?: number;
  stats?: number;
  className?: string;
  cardClassName?: string;
};

function DetailCard({ rows, className }: { rows: number; className?: string }) {
  return (
    <SkeletonCard className={cn("gap-4 px-5 py-5", className)}>
      <SkeletonLine className="h-5 w-32" />
      <div className="flex flex-col">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 border-b border-border/60 py-2.5 last:border-0">
            <SkeletonLine className="h-3 w-24" />
            <SkeletonLine className="h-3 w-32" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  );
}

export function SkeletonDetail({ cards = 2, rows = 5, stats = 0, className, cardClassName }: Props) {
  return (
    <div className={cn("flex flex-col gap-6", className)} aria-hidden="true">
      {stats > 0 && <SkeletonStatGrid count={stats} columns="grid-cols-2 gap-4 lg:grid-cols-4" />}
      <div className={cn("grid grid-cols-1 items-start gap-4", cards > 1 && "lg:grid-cols-2")}>
        {Array.from({ length: cards }, (_, i) => <DetailCard key={i} rows={rows} className={cardClassName} />)}
      </div>
    </div>
  );
}
