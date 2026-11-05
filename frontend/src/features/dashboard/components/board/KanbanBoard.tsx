"use client";
import { memo, useCallback, useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DndContext, DragOverlay, closestCorners, pointerWithin, useDraggable, useDroppable } from "@dnd-kit/core";
import type { ColumnConfig } from "./KanbanColumn";
import { KanbanColumn } from "./KanbanColumn";
import { BoardCard } from "./BoardCard";
import { useBoardDnd, type BoardDndConfig } from "../../hooks/useBoardDnd";
import { cn } from "@/lib/utils";

type ItemProps<T> = { item: T; column: string; rendered: ReactNode; disabled: boolean; suppressClickUntil: React.RefObject<number> };
const DraggableItem = memo(function DraggableItem<T extends { id: number }>({ item, column, rendered, disabled, suppressClickUntil }: ItemProps<T>) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${column}:${item.id}`, data: { item, column }, disabled,
  });
  // The activator belongs on the whole card: the former 24px edge handle missed ordinary card presses.
  return <div ref={setNodeRef} className="relative touch-pan-y" {...(!disabled ? { ...attributes, ...listeners } : {})} onClickCapture={(event) => {
    if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
  }}>
    <div className={isDragging ? "opacity-0" : undefined}>{rendered}</div>
    {isDragging && <div aria-hidden className="absolute inset-0 rounded-lg border-2 border-dashed border-primary bg-primary-subtle" />}
  </div>;
}) as <T extends { id: number }>(props: ItemProps<T>) => ReactNode;

type ColumnProps<T extends { id: number }> = {
  tab: string; column: ColumnConfig<T>; highlight: "allowed" | "blocked" | null;
  dnd: BoardDndConfig<T>; suppressClickUntil: React.RefObject<number>; footerSlot?: ReactNode; showDropSlot: boolean;
};
const BoardColumn = memo(function BoardColumn<T extends { id: number }>({ tab, column, highlight, dnd, suppressClickUntil, footerSlot, showDropSlot }: ColumnProps<T>) {
  const { setNodeRef } = useDroppable({ id: column.key });
  const wrapItem = useCallback((item: T, from: string, rendered: ReactNode) => <DraggableItem item={item} column={from} rendered={rendered}
    disabled={!dnd.canDrag(item, from)} suppressClickUntil={suppressClickUntil} />, [dnd, suppressClickUntil]);
  return <div className="w-5/6 shrink-0 snap-start sm:w-[46%] lg:w-auto">
    <KanbanColumn tab={tab} column={column}
      className={`h-full rounded-2xl bg-surface-sunken ${highlight === "allowed" ? "outline-2 outline-primary bg-primary-subtle" : highlight === "blocked" ? "cursor-not-allowed outline-2 outline-danger bg-danger-subtle" : ""}`}
      wrapItem={wrapItem} footerSlot={footerSlot} showDropSlot={showDropSlot} droppableRef={setNodeRef} />
  </div>;
}) as <T extends { id: number }>(props: ColumnProps<T>) => ReactNode;

export function KanbanBoard<T extends { id: number }>({ tab, columns, dnd, footerSlot }: { tab: string; columns: ColumnConfig<T>[]; dnd: BoardDndConfig<T>; footerSlot?: ReactNode }) {
  const keys = useMemo(() => columns.map((column) => column.key), [columns]);
  const drag = useBoardDnd(tab, keys, dnd);
  return <DndContext id={`dashboard-board-${tab}`} sensors={drag.sensors} autoScroll
    collisionDetection={(args) => { const hits = pointerWithin(args); return hits.length ? hits : closestCorners(args); }}
    accessibility={{ screenReaderInstructions: { draggable: "Press Space to lift, arrow keys to choose a column, Space to drop, or Escape to cancel." },
      announcements: {
        onDragStart: ({ active }) => `Picked up ${dnd.label(active.data.current?.item as T)}.`,
        onDragOver: ({ over }) => over ? `Over ${over.id}.` : "Outside a column.",
        onDragEnd: ({ over }) => over ? `Dropped in ${over.id}.` : "Move cancelled.",
        onDragCancel: () => "Move cancelled.",
      } }}
    onDragStart={drag.onDragStart} onDragOver={drag.onDragOver} onDragEnd={drag.onDragEnd} onDragCancel={drag.onDragCancel}>
    <div className={cn("flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 lg:grid lg:overflow-visible lg:pb-0", tab === "tasks" ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {columns.map((column) => <BoardColumn key={column.key} tab={tab} column={column}
        highlight={drag.active && drag.over === column.key && drag.active.from !== column.key
          ? dnd.canDrop(drag.active.item, drag.active.from, column.key) ? "allowed" : "blocked" : null}
        dnd={dnd} suppressClickUntil={drag.suppressClickUntil} footerSlot={footerSlot} showDropSlot={!!drag.active} />)}
    </div>
    {typeof document !== "undefined" && createPortal(<DragOverlay dropAnimation={null}>
      {drag.active && <div aria-hidden className="pointer-events-none w-72 rotate-1 scale-[1.02] shadow-[var(--shadow-overlay)] motion-reduce:rotate-0 motion-reduce:scale-100">
        <BoardCard title={dnd.label(drag.active.item)} meta={drag.active.from} />
      </div>}
    </DragOverlay>, document.body)}
  </DndContext>;
}
