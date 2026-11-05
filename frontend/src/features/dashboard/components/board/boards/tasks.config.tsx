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

type TaskColumn = "todo" | "in_progress" | "on_hold" | "done";
const STATUS: Record<TaskColumn, BoardTask["status"]> = { todo: "pending", in_progress: "progress", on_hold: "on_hold", done: "done" };

const TaskCard = memo(function TaskCard({ item, column }: { item: BoardTask; column: TaskColumn }) {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const canManage = can("create_task");
  const done = useMutation({
    mutationFn: () => moveBoardItem(queryClient, "tasks", item, column, {
      item: { ...item, status: "done", is_overdue: false }, to: "done", request: () => tasksApi.setStatus(item.id, "done"),
      errorTitle: "Couldn't mark task done",
    }),
  });
  const nudge = useMutation({
    mutationFn: () => api.post<void>(`/dashboard/board/tasks/${item.id}/nudge`),
    onSuccess: () => toastManager.add({ title: "Nudge sent", type: "success" }),
    onError: (error: Error) => toastManager.add({ title: "Couldn't nudge worker", description: error.message, type: "error" }),
  });
  const late = item.is_overdue && column !== "done" && column !== "on_hold";
  return <BoardCard title={item.title} taskId={item.id}
    tone={column === "done" ? "muted" : undefined}
    meta={column === "done" || column === "on_hold" ? undefined : <span className={`flex items-center gap-1 ${late ? "text-danger" : ""}`}><CalendarDays className="size-3.5" aria-hidden />{item.due_label}
      {late && <TriangleAlert className="size-3.5" aria-label="Overdue" />}
    </span>}
    badge={<span className="flex flex-wrap justify-end gap-1">
      {column === "done" && <Check className="size-3.5 text-success" aria-label="Completed" />}
      {item.priority === "urgent" && <Badge className={`${BOARD_BADGE_CLASS} bg-danger-subtle text-danger-subtle-text`}>Urgent</Badge>}
      {item.priority === "high" && <Badge className={`${BOARD_BADGE_CLASS} bg-warning-subtle text-warning-subtle-text`}>High</Badge>}
    </span>}
    footer={<BoardBooth number={item.booth_number} />}
    trailing={<BoardAvatar name={item.assignee?.name ?? null} village={item.village} />}
    actions={canManage && item.status !== "done" ? <>
      {late && item.assignee && <Button size="xs" variant="ghost" disabled={nudge.isPending} onClick={() => nudge.mutate()}>Nudge</Button>}
      <Button size="xs" variant="ghost" disabled={done.isPending} onClick={() => done.mutate()}>Mark done</Button>
    </> : undefined} />;
});

const COLUMNS: ColumnConfig<BoardTask>[] = [
  { key: "todo", title: "To do", tone: "info", emptyTitle: "No tasks to do", fetchPage: (cursor) => taskPage("todo", cursor), renderItem: (item) => <TaskCard item={item} column="todo" /> },
  { key: "in_progress", title: "In progress", tone: "info", emptyTitle: "No tasks in progress", fetchPage: (cursor) => taskPage("in_progress", cursor), renderItem: (item) => <TaskCard item={item} column="in_progress" /> },
  { key: "on_hold", title: "On hold", tone: "warning", emptyTitle: "No tasks on hold", fetchPage: (cursor) => taskPage("on_hold", cursor), renderItem: (item) => <TaskCard item={item} column="on_hold" /> },
  { key: "done", title: "Done", tone: "success", emptyTitle: "No completed tasks yet", fetchPage: (cursor) => taskPage("done", cursor), renderItem: (item) => <TaskCard item={item} column="done" /> },
];

export function TasksBoard() {
  const { can } = useMe();
  const canManage = can("create_task");
  const dnd = useMemo<BoardDndConfig<BoardTask>>(() => ({
    canDrag: () => canManage,
    canDrop: (_item, from, to) => from !== to && to in STATUS,
    label: (item) => item.title,
    onDrop: async (item, _from, to): Promise<MoveCommand<BoardTask>> => {
      const status = STATUS[to as TaskColumn];
      return { item: { ...item, status, is_overdue: status !== "done" && status !== "on_hold" && !!item.due_at && Date.parse(item.due_at) < Date.now() }, to,
        request: () => tasksApi.setStatus(item.id, status) };
    },
  }), [canManage]);
  return <KanbanBoard tab="tasks" columns={COLUMNS} dnd={dnd}
    footerSlot={canManage ? <CreateTaskButton size="sm" variant="ghost" aria-label="New task" className="h-8 w-full rounded-lg border border-dashed border-border text-text-subtlest">+</CreateTaskButton> : undefined} />;
}
