"use client";
import Link from "next/link";
import { memo } from "react";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/ToastProvider";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { tasksApi } from "@/features/tasks/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { api } from "@/lib/api";
import type { BoardPage, BoardTask } from "../../../types";
import { BoardCard } from "../BoardCard";
import { KanbanBoard } from "../KanbanBoard";
import type { ColumnConfig } from "../KanbanColumn";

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
  return <BoardCard title={item.title} taskId={item.id}
    meta={`Booth ${item.booth_number}, ${item.village} · ${item.assignee?.name ?? "Unassigned"}`}
    badge={item.status === "on_hold" ? <span className="shrink-0 rounded-full bg-warning-subtle px-2 py-0.5 text-xs font-medium text-warning-subtle-text">On hold</span> : undefined}
    footer={<span className={late ? "text-danger" : undefined}>{item.due_label}</span>}
    actions={canManage && item.status !== "done" ? <>
      {column === "overdue" && item.assignee && <Button size="xs" variant="outline" disabled={nudge.isPending} onClick={() => nudge.mutate()}>Nudge</Button>}
      {item.status !== "on_hold" && <Button size="xs" variant="outline" disabled={done.isPending} onClick={() => done.mutate()}>Mark done</Button>}
    </> : undefined} />;
});

const COLUMNS: ColumnConfig<BoardTask>[] = [
  { key: "overdue", title: "Overdue", fetchPage: (cursor) => taskPage("overdue", cursor), renderItem: (item) => <TaskCard item={item} column="overdue" /> },
  { key: "todo", title: "To do", fetchPage: (cursor) => taskPage("todo", cursor), renderItem: (item) => <TaskCard item={item} column="todo" /> },
  { key: "done", title: "Done", fetchPage: (cursor) => taskPage("done", cursor), renderItem: (item) => <TaskCard item={item} column="done" /> },
];

export function TasksBoard() {
  const { can } = useMe();
  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <Link href="/tasks" className="text-xs font-medium text-primary hover:underline">View all tasks</Link>
      {can("create_task") && <CreateTaskButton variant="outline" size="sm">New task</CreateTaskButton>}
    </div>
    <KanbanBoard tab="tasks" columns={COLUMNS} />
  </div>;
}
