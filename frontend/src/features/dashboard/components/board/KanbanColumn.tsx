"use client";
import { useState, type ReactNode } from "react";
import { Loader2, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useBoardColumn } from "../../hooks/useBoardColumn";
import type { BoardPage } from "../../types";

export type ColumnConfig<T> = { key: string; title: string; tone?: "danger" | "warning" | "info" | "success" | "neutral"; emptyTitle?: string; fetchPage: (cursor: string | null) => Promise<BoardPage<T>>; renderItem: (item: T) => ReactNode };
type Props<T> = { tab: string; column: ColumnConfig<T>; className?: string; wrapItem?: (item: T, column: string, rendered: ReactNode) => ReactNode };

export function KanbanColumn<T extends { id: number }>({ tab, column, className, wrapItem }: Props<T>) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const q = useBoardColumn(tab, column.key, column.fetchPage);
  const sentinel = useInfiniteScroll(!!q.hasNextPage && !q.isFetching && !q.error, q.loadMore, root, "200px 0px");
  return (
    <section aria-label={column.title} className={className ?? "min-w-0 rounded-xl border border-border bg-page"}>
      <header className="sticky top-0 z-10 flex h-12 items-center justify-between gap-2 border-b border-border bg-page px-4">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-subtle">
          <span aria-hidden className={`size-2 rounded-full ${column.tone === "danger" ? "bg-danger" : column.tone === "warning" ? "bg-warning" : column.tone === "success" ? "bg-success" : column.tone === "info" ? "bg-primary" : "bg-neutral-subtle-text"}`} />
          {column.title}
        </h3>
        {q.count !== undefined && <span className="rounded-full bg-neutral-subtle px-2 py-0.5 text-xs font-medium tabular-nums text-text-subtle">{q.count}</span>}
      </header>
      <div ref={setRoot} className="h-[520px] overflow-y-auto overscroll-contain p-3 [scrollbar-width:thin] [scrollbar-color:var(--color-border-strong)_transparent]">
        {q.isLoading ? <div className="space-y-3" aria-label={`Loading ${column.title}`}>{Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} className="h-32"><SkeletonLine className="h-4 w-3/4" /><SkeletonLine className="h-3 w-1/2" /><SkeletonLine className="h-3 w-24" /></SkeletonCard>)}</div>
          : q.error && q.items.length === 0 ? <div className="flex flex-col items-start gap-2 p-2"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>
          : q.items.length === 0 ? <EmptyState icon={Rows3} title={column.emptyTitle ?? `No ${column.title.toLowerCase()} items`} size="compact" variant="inline" />
          : <div className="space-y-3">{q.items.map((item) => <div key={item.id}>{wrapItem ? wrapItem(item, column.key, column.renderItem(item)) : column.renderItem(item)}</div>)}</div>}
        {q.error && q.items.length > 0 && <div className="flex items-center gap-2 p-2"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>}
        {q.hasNextPage && !q.error && <div ref={sentinel} className="h-4" aria-hidden />}
        {q.isFetchingNextPage && <div className="flex justify-center py-2" role="status"><Loader2 className="size-4 animate-spin text-text-subtle" /><span className="sr-only">Loading more</span></div>}
      </div>
    </section>
  );
}
