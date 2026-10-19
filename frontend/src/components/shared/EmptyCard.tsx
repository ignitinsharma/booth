import { cn } from "@/lib/utils";

/** Compact placeholder for one empty group inside a page. Page-level empties use `EmptyState`. */
export function EmptyCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-text-subtle", className)}>
      {children}
    </div>
  );
}
