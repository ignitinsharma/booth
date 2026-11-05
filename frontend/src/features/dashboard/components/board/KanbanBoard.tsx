"use client";
import { type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { DndContext, DragOverlay, useDraggable, useDroppable } from "@dnd-kit/core";
import type { ColumnConfig } from "./KanbanColumn";
import { KanbanColumn } from "./KanbanColumn";
import { BoardCard } from "./BoardCard";
import { useBoardDnd, type BoardDndConfig } from "../../hooks/useBoardDnd";

type ItemProps<T> = { item: T; column: string; rendered: ReactNode; disabled: boolean; suppressClickUntil: React.RefObject<number> };
function DraggableItem<T extends { id: number }>({ item, column, rendered, disabled, suppressClickUntil }: ItemProps<T>) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: `${column}:${item.id}`, data: { item, column }, disabled,
  });
  return <div ref={setNodeRef} className="relative" onClickCapture={(event) => {
    if (Date.now() < suppressClickUntil.current) { event.preventDefault(); event.stopPropagation(); }
  }}>
    <div className={isDragging ? "opacity-0" : undefined}>{rendered}</div>
    {isDragging && <div aria-hidden className="absolute inset-0 rounded-xl border-2 border-dashed border-primary bg-primary-subtle" />}
    {!disabled && <button ref={setActivatorNodeRef} type="button" aria-label="Drag card to another column"
      className="absolute left-2 top-3 z-20 rounded-lg p-1 text-text-subtlest hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:outline-focus"
      {...attributes} {...listeners}><GripVertical className="size-4" aria-hidden /></button>}
  </div>;
}

function BoardColumn<T extends { id: number }>({ tab, column, active, over, dnd, suppressClickUntil }: {
  tab: string; column: ColumnConfig<T>; active: { item: T; from: string } | null; over: string | null;
  dnd: BoardDndConfig<T>; suppressClickUntil: React.RefObject<number>;
}) {
  const { setNodeRef } = useDroppable({ id: column.key });
  const highlighted = active && over === column.key && active.from !== column.key;
  const allowed = highlighted && dnd.canDrop(active.item, active.from, column.key);
  return <div ref={setNodeRef} className="w-5/6 shrink-0 snap-start sm:w-1/2 md:w-auto">
    <KanbanColumn tab={tab} column={column}
      className={`h-full rounded-xl border bg-page ${highlighted ? allowed ? "border-primary bg-primary-subtle" : "border-danger bg-danger-subtle" : "border-border"}`}
      wrapItem={(item, from, rendered) => <DraggableItem item={item} column={from} rendered={rendered}
        disabled={!dnd.canDrag(item, from)} suppressClickUntil={suppressClickUntil} />} />
  </div>;
}

export function KanbanBoard<T extends { id: number }>({ tab, columns, dnd }: { tab: string; columns: ColumnConfig<T>[]; dnd: BoardDndConfig<T> }) {
  const keys = columns.map((column) => column.key);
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
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
      {columns.map((column) => <BoardColumn key={column.key} tab={tab} column={column} active={drag.active} over={drag.over} dnd={dnd} suppressClickUntil={drag.suppressClickUntil} />)}
    </div>
    <DragOverlay dropAnimation={null}>
      {drag.active && <div aria-hidden className="pointer-events-none w-72 rotate-1 scale-[1.02] shadow-[var(--shadow-overlay)] motion-reduce:rotate-0 motion-reduce:scale-100">
        <BoardCard title={dnd.label(drag.active.item)} meta={drag.active.from} />
      </div>}
    </DragOverlay>
  </DndContext>;
}
