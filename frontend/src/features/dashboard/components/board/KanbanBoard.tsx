"use client";
import type { ColumnConfig } from "./KanbanColumn";
import { KanbanColumn } from "./KanbanColumn";

export function KanbanBoard<T extends { id: number }>({ tab, columns }: { tab: string; columns: ColumnConfig<T>[] }) {
  return <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
    {columns.map((column) => <KanbanColumn key={column.key} tab={tab} column={column} className="w-5/6 shrink-0 snap-start rounded-xl border border-border bg-page sm:w-1/2 md:w-auto" />)}
  </div>;
}
