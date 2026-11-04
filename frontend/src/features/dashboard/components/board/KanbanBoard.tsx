"use client";
import type { ColumnConfig } from "./KanbanColumn";
import { KanbanColumn } from "./KanbanColumn";

export function KanbanBoard<T extends { id: number }>({ tab, columns }: { tab: string; columns: ColumnConfig<T>[] }) {
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
    {columns.map((column) => <KanbanColumn key={column.key} tab={tab} column={column} />)}
  </div>;
}
