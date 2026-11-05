"use client";
import { memo, useCallback, useMemo, type ReactNode } from "react";
import { DndContext, DragOverlay, useDraggable, useDroppable } from "@dnd-kit/core";
import type { ColumnConfig } from "./KanbanColumn";
import { KanbanColumn } from "./KanbanColumn";
import { BoardCard } from "./BoardCard";
import { useBoardDnd, type BoardDndConfig } from "../../hooks/useBoardDnd";

type ItemProps<T> = { item: T; column: string; rendered: ReactNode; disabled: boolean; suppressClickUntil: React.RefObject<number> };
const DraggableItem = memo(function DraggableItem<T extends { id: number }>({ item, column, rendered, disabled, suppressClickUntil }: ItemProps<T>) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `${column}:${item.id}`, data: { item, column }, disabled,
  });
  return <div ref={setNodeRef} className="relative" onClickCapture={(event) => {
    if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
  }}>
    <div className={isDragging ? "opacity-0" : undefined}>{rendered}</div>
    {isDragging && <div aria-hidden className="absolute inset-0 rounded-lg border-2 border-dashed border-primary bg-primary-subtle" />}
    {!disabled && !isDragging && <button ref={setActivatorNodeRef} type="button" aria-label="Drag card to another column"
      className="absolute -left-2 top-3 z-20 size-6 cursor-grab rounded-lg bg-transparent focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing"
      {...attributes} {...listeners} />}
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
  return <div ref={setNodeRef} className="w-5/6 shrink-0 snap-start sm:w-1/2 md:w-auto">
    <KanbanColumn tab={tab} column={column}
      className={`h-full rounded-2xl bg-page ${highlight === "allowed" ? "outline-2 outline-primary bg-primary-subtle" : highlight === "blocked" ? "cursor-not-allowed outline-2 outline-danger bg-danger-subtle" : ""}`}
      wrapItem={wrapItem} footerSlot={footerSlot} showDropSlot={showDropSlot} />
  </div>;
}) as <T extends { id: number }>(props: ColumnProps<T>) => ReactNode;

export function KanbanBoard<T extends { id: number }>({ tab, columns, dnd, footerSlot }: { tab: string; columns: ColumnConfig<T>[]; dnd: BoardDndConfig<T>; footerSlot?: ReactNode }) {
  const keys = useMemo(() => columns.map((column) => column.key), [columns]);
  const drag = useBoardDnd(tab, keys, dnd);
  return <DndContext sensors={drag.sensors} autoScroll
    accessibility={{ screenReaderInstructions: { draggable: "Press Space to lift, arrow keys to choose a column, Space to drop, or Escape to cancel." },
      announcements: {
        onDragStart: ({ active }) => `Picked up ${dnd.label(active.data.current?.item as T)}.`,
        onDragOver: ({ over }) => over ? `Over ${over.id}.` : "Outside a column.",
        onDragEnd: ({ over }) => over ? `Dropped in ${over.id}.` : "Move cancelled.",
        onDragCancel: () => "Move cancelled.",
      } }}
    onDragStart={drag.onDragStart} onDragOver={drag.onDragOver} onDragEnd={drag.onDragEnd} onDragCancel={drag.onDragCancel}>
    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
      {columns.map((column) => <BoardColumn key={column.key} tab={tab} column={column}
        highlight={drag.active && drag.over === column.key && drag.active.from !== column.key
          ? dnd.canDrop(drag.active.item, drag.active.from, column.key) ? "allowed" : "blocked" : null}
        dnd={dnd} suppressClickUntil={drag.suppressClickUntil} footerSlot={footerSlot} showDropSlot={!!drag.active} />)}
    </div>
    <DragOverlay dropAnimation={null}>
      {drag.active && <div aria-hidden className="pointer-events-none w-72 rotate-1 scale-[1.02] shadow-[var(--shadow-overlay)] motion-reduce:rotate-0 motion-reduce:scale-100">
        <BoardCard title={dnd.label(drag.active.item)} meta={drag.active.from} />
      </div>}
    </DragOverlay>
  </DndContext>;
}
