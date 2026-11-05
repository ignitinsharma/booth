"use client";
import { memo, useMemo } from "react";
import { CalendarDays, Check, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { toastManager } from "@/components/ui/ToastProvider";
import { tasksApi } from "@/features/tasks/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { api } from "@/lib/api";
import type { BoardPage, BoardTask } from "../../../types";
import { BOARD_BADGE_CLASS, BoardAvatar, BoardBooth, BoardCard } from "../BoardCard";
import { KanbanBoard } from "../KanbanBoard";
import type { ColumnConfig } from "../KanbanColumn";
import { moveBoardItem, type BoardDndConfig, type MoveCommand } from "../../../hooks/useBoardDnd";

const taskPage = (column: string, cursor: string | null) => api.get<BoardPage<BoardTask>>(
  `/dashboard/board/tasks?column=${column}&limit=15${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);

const TaskCard = memo(function TaskCard({ item, column }: { item: BoardTask; column: "overdue" | "todo" | "done" }) {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const canManage = can("create_task");
  const done = useMutation({
    mutationFn: () => moveBoardItem(queryClient, "tasks", item, column, {
      item: { ...item, status: "done" }, to: "done", request: () => tasksApi.setStatus(item.id, "done"),
      errorTitle: "Couldn't mark task done",
    }),
  });
  const nudge = useMutation({
    mutationFn: () => api.post<void>(`/dashboard/board/tasks/${item.id}/nudge`),
    onSuccess: () => toastManager.add({ title: "Nudge sent", type: "success" }),
    onError: (error: Error) => toastManager.add({ title: "Couldn't nudge worker", description: error.message, type: "error" }),
  });
  const late = column === "overdue";
  return <BoardCard title={item.title} taskId={item.id}
    tone={column === "done" ? "muted" : undefined}
    meta={<span className={`flex items-center gap-1 ${late ? "text-danger" : ""}`}><CalendarDays className="size-3.5" aria-hidden />{item.due_label}
      {late && <TriangleAlert className="size-3.5" aria-label="Overdue" />}
      {column === "done" && <Check className="size-3.5 text-success" aria-label="Completed" />}
    </span>}
    badge={<span className="flex flex-wrap justify-end gap-1">
      {item.status === "on_hold" && <Badge className={`${BOARD_BADGE_CLASS} bg-warning-subtle text-warning-subtle-text`}>On hold</Badge>}
      {item.priority === "urgent" && <Badge className={`${BOARD_BADGE_CLASS} bg-danger-subtle text-danger-subtle-text`}>Urgent</Badge>}
      {item.priority === "high" && <Badge className={`${BOARD_BADGE_CLASS} bg-warning-subtle text-warning-subtle-text`}>High</Badge>}
    </span>}
    footer={<BoardBooth number={item.booth_number} />}
    trailing={<BoardAvatar name={item.assignee?.name ?? null} village={item.village} />}
    actions={canManage && item.status !== "done" ? <>
      {column === "overdue" && item.assignee && <Button size="xs" variant="ghost" disabled={nudge.isPending} onClick={() => nudge.mutate()}>Nudge</Button>}
      <Button size="xs" variant="ghost" disabled={done.isPending} onClick={() => done.mutate()}>Mark done</Button>
    </> : undefined} />;
});

const COLUMNS: ColumnConfig<BoardTask>[] = [
  { key: "overdue", title: "Overdue", tone: "danger", emptyTitle: "Nothing overdue", fetchPage: (cursor) => taskPage("overdue", cursor), renderItem: (item) => <TaskCard item={item} column="overdue" /> },
  { key: "todo", title: "To do", tone: "info", emptyTitle: "No tasks to do", fetchPage: (cursor) => taskPage("todo", cursor), renderItem: (item) => <TaskCard item={item} column="todo" /> },
  { key: "done", title: "Done", tone: "success", emptyTitle: "No completed tasks yet", fetchPage: (cursor) => taskPage("done", cursor), renderItem: (item) => <TaskCard item={item} column="done" /> },
];

export function TasksBoard() {
  const { can } = useMe();
  const canManage = can("create_task");
  const dnd = useMemo<BoardDndConfig<BoardTask>>(() => ({
    canDrag: () => canManage,
    canDrop: (_item, from, to) => from !== to && (
      (from === "done" && (to === "todo" || to === "overdue")) ||
      ((from === "todo" || from === "overdue") && to === "done")),
    invalidDropMessage: () => "Extend the due date to move this task.",
    label: (item) => item.title,
    onDrop: async (item, from, to): Promise<MoveCommand<BoardTask>> => {
      if (from !== "done") return { item: { ...item, status: "done" }, to,
        request: () => tasksApi.setStatus(item.id, "done") };
      const actual = item.due_at && Date.parse(item.due_at) < Date.now() ? "overdue" : "todo";
      return { item: { ...item, status: "pending" }, to: actual,
        request: () => tasksApi.setStatus(item.id, "pending"),
        successMessage: actual !== to ? actual === "overdue"
          ? "Moved back to Overdue because its due date has passed."
          : "Moved to To do because this task is not overdue." : undefined };
    },
  }), [canManage]);
  return <KanbanBoard tab="tasks" columns={COLUMNS} dnd={dnd}
    footerSlot={canManage ? <CreateTaskButton size="sm" variant="ghost" aria-label="New task" className="h-8 w-full rounded-lg border border-dashed border-border text-text-subtlest">+</CreateTaskButton> : undefined} />;
}
