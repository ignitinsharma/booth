"use client";
import { memo, useMemo } from "react";
import { CalendarDays, Check, MapPin } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/ToastProvider";
import { tasksApi } from "@/features/tasks/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { api } from "@/lib/api";
import type { BoardPage, BoardTask } from "../../../types";
import { BoardCard } from "../BoardCard";
import { KanbanBoard } from "../KanbanBoard";
import type { ColumnConfig } from "../KanbanColumn";
import type { BoardDndConfig, MoveCommand } from "../../../hooks/useBoardDnd";

const taskPage = (column: string, cursor: string | null) => api.get<BoardPage<BoardTask>>(
  `/dashboard/board/tasks?column=${column}&limit=15${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
type TaskPages = InfiniteData<BoardPage<BoardTask>, string | null>;

const TaskCard = memo(function TaskCard({ item, column }: { item: BoardTask; column: "overdue" | "todo" | "done" }) {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const canManage = can("create_task");
  const done = useMutation({
    mutationFn: () => tasksApi.setStatus(item.id, "done"),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["dashboard-board", "tasks"] });
      const previous = queryClient.getQueriesData<TaskPages>({ queryKey: ["dashboard-board", "tasks"] });
      previous.forEach(([key, data]) => {
        if (!data) return;
        const target = key[2];
        queryClient.setQueryData<TaskPages>(key, {
          ...data,
          pages: data.pages.map((page, index) => ({
            ...page,
            items: target === "done" && index === 0
              ? [{ ...item, status: "done" as const }, ...page.items.filter((row) => row.id !== item.id)]
              : page.items.filter((row) => row.id !== item.id),
            counts: page.counts ? { ...page.counts,
              [column]: Math.max(0, (page.counts[column] ?? 0) - 1),
              done: (page.counts.done ?? 0) + 1 } : undefined,
          })),
        });
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toastManager.add({ title: "Couldn't mark task done", description: error.message, type: "error" });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard-board", "tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const nudge = useMutation({
    mutationFn: () => api.post<void>(`/dashboard/board/tasks/${item.id}/nudge`),
    onSuccess: () => toastManager.add({ title: "Nudge sent", type: "success" }),
    onError: (error: Error) => toastManager.add({ title: "Couldn't nudge worker", description: error.message, type: "error" }),
  });
  const late = column === "overdue";
  return <BoardCard title={item.title} taskId={item.id} className="pl-9"
    tone={late ? "danger" : column === "done" ? "muted" : undefined}
    leading={column === "done" ? <Check className="size-3.5 text-success" aria-label="Completed" /> : undefined}
    meta={<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant="outline" className="h-5">Booth {item.booth_number}</Badge>
      <span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden />{item.village}</span>
      {item.assignee ? <span className="flex items-center gap-1"><Avatar size="sm" className="size-4"><AvatarFallback className="text-[9px]">{item.assignee.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>{item.assignee.name}</span>
        : <span className="italic text-text-subtlest">Unassigned</span>}
    </div>}
    badge={<span className="flex flex-wrap justify-end gap-1">
      {item.status === "on_hold" && <Badge className="bg-warning-subtle text-warning-subtle-text">On hold</Badge>}
      {item.priority === "urgent" && <Badge variant="destructive">Urgent</Badge>}
      {item.priority === "high" && <Badge className="bg-warning-subtle text-warning-subtle-text">High</Badge>}
    </span>}
    footer={<span className={`flex items-center gap-1 ${late ? "text-danger" : ""}`}><CalendarDays className="size-3.5" aria-hidden />{item.due_label}</span>}
    actions={canManage && item.status !== "done" ? <>
      {column === "overdue" && item.assignee && <Button size="xs" variant="outline" disabled={nudge.isPending} onClick={() => nudge.mutate()}>Nudge</Button>}
      <Button size="xs" variant="outline" disabled={done.isPending} onClick={() => done.mutate()}>Mark done</Button>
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
  return <KanbanBoard tab="tasks" columns={COLUMNS} dnd={dnd} />;
}
