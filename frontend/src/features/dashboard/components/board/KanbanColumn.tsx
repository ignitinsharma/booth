"use client";
import { useCallback, useState, type ReactNode } from "react";
import { Loader2, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useBoardColumn } from "../../hooks/useBoardColumn";
import type { BoardPage } from "../../types";

export type ColumnConfig<T> = { key: string; title: string; tone?: "danger" | "warning" | "info" | "success" | "neutral"; emptyTitle?: string; fetchPage: (cursor: string | null) => Promise<BoardPage<T>>; renderItem: (item: T) => ReactNode };
type Props<T> = { tab: string; column: ColumnConfig<T>; className?: string; wrapItem?: (item: T, column: string, rendered: ReactNode) => ReactNode; footerSlot?: ReactNode; showDropSlot?: boolean; droppableRef?: (node: HTMLDivElement | null) => void };

export function KanbanColumn<T extends { id: number }>({ tab, column, className, wrapItem, footerSlot, showDropSlot, droppableRef }: Props<T>) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const attachRoot = useCallback((node: HTMLDivElement | null) => { setRoot(node); droppableRef?.(node); }, [droppableRef]);
  const q = useBoardColumn(tab, column.key, column.fetchPage);
  const sentinel = useInfiniteScroll(!!q.hasNextPage && !q.isFetching && !q.error, q.loadMore, root, "200px 0px");
  return (
    <section aria-label={column.title} className={className ?? "min-w-0 rounded-2xl bg-surface-sunken"}>
      <header className="sticky top-0 z-10 flex h-8 items-center gap-2 rounded-t-2xl bg-surface-sunken px-2">
        <h3 className="text-xs font-semibold text-text-subtle">{column.title}</h3>
        {q.count !== undefined && <span className="text-xs tabular-nums text-text-subtlest">{q.count}</span>}
      </header>
      <div ref={attachRoot} className="board-column-scroll h-[520px] min-h-[520px] space-y-2 overflow-y-auto overscroll-contain p-2 touch-pan-y">
        {q.isLoading ? <div className="space-y-2" aria-label={`Loading ${column.title}`}>{Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} className="h-28 rounded-lg border border-border bg-surface p-3"><SkeletonLine className="h-4 w-3/4" /><SkeletonLine className="mt-2 h-3 w-1/2" /><SkeletonLine className="mt-3 h-3 w-24" /></SkeletonCard>)}</div>
          : q.error && q.items.length === 0 ? <div className="flex flex-col items-start gap-2 p-2"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>
          : q.items.length === 0 ? showDropSlot ? null : <EmptyState icon={Rows3} title={column.emptyTitle ?? `No ${column.title.toLowerCase()} items`} size="micro" variant="inline" />
          : <div className="space-y-2">{q.items.map((item) => <div key={item.id}>{wrapItem ? wrapItem(item, column.key, column.renderItem(item)) : column.renderItem(item)}</div>)}</div>}
        {q.error && q.items.length > 0 && <div className="flex items-center gap-2 p-2"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>}
        {!q.isLoading && (showDropSlot ? <div aria-hidden className="flex h-8 items-center justify-center rounded-lg border border-dashed border-border text-xs text-text-subtlest">Drop here</div> : footerSlot)}
        {q.hasNextPage && !q.error && <div ref={sentinel} className="h-4" aria-hidden />}
        {q.isFetchingNextPage && <div className="flex justify-center py-2" role="status"><Loader2 className="size-4 animate-spin text-text-subtle" /><span className="sr-only">Loading more</span></div>}
      </div>
    </section>
  );
}
