"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { ApiError } from "@/lib/api";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { tasksApi } from "../api";
import { taskDetailQuery } from "../task-detail-query";

export const EXTEND_OPTIONS = [
  { hours: 24, label: "1 day" },
  { hours: 48, label: "2 days" },
  { hours: 24 * 7, label: "1 week" },
];

const PRIORITY_LABEL = { normal: "Normal", high: "High", urgent: "Urgent" } as const;

export function useTaskDetail(id: number) {
  const queryClient = useQueryClient();
  const { can, me } = useMe();
  const [note, setNote] = useState("");
  const [reassignTo, setReassignTo] = useState<string | null>(null);

  const { data: t, isPending, error, refetch } = useQuery({
    ...taskDetailQuery(id),
    enabled: Number.isSafeInteger(id) && id > 0,
  });

  // after any change, refresh this task and everything that shows task counts
  const refresh = () =>
    Promise.all(
      ["task", "tasks", "field-task", "booth", "booths", "person", "people", "dashboard", "nav-counts"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    );
  const action = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), onSuccess: refresh });
  const run = (fn: () => Promise<unknown>) => action.mutate(fn);

  const assigneeChoice = reassignTo ?? (t?.assignee_id ? String(t.assignee_id) : "");

  return {
    isLoading: isPending,
    notFound: !Number.isSafeInteger(id) || id <= 0 || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    canManage: can("create_task"),
    isAdmin: me?.role === "admin",
    busy: action.isPending,
    actionError: action.error?.message ?? "",
    task: t && {
      ...t,
      statusInfo: TASK_STATUS[t.status],
      priorityChip: PRIORITY[t.priority],
      details: [
        { label: "Booth", value: `Booth ${t.booth_number} · ${t.village}`, href: `/booths/${t.booth_id}` },
        { label: "Assigned to", value: t.assignee ?? "Unassigned" },
        { label: "Priority", value: PRIORITY_LABEL[t.priority] },
        { label: "Due", value: t.due, alert: t.overdue },
        { label: "Created by", value: t.created_by ?? "—" },
      ],
      isDone: t.state === "done",
      isOnHold: t.state === "on_hold",
    },
    complete: () => run(() => tasksApi.setStatus(id, "done")),
    reopen: () => run(() => tasksApi.setStatus(id, "pending")),
    resume: () => run(() => tasksApi.setStatus(id, "progress")),
    extend: (hours: number) => run(() => tasksApi.extend(id, hours)),
    // reassign
    personItems: (t?.people ?? []).map((p) => ({ value: String(p.id), label: p.name })),
    assigneeChoice,
    setReassignTo: (v: string | null) => {
      if (action.isError) action.reset();
      setReassignTo(v);
    },
    canReassign: !!assigneeChoice && assigneeChoice !== String(t?.assignee_id ?? "") && !action.isPending,
    reassign: () => run(async () => {
      await tasksApi.reassign(id, Number(assigneeChoice));
      setReassignTo(null);
    }),
    // notes
    note,
    setNote: (v: string) => {
      if (action.isError) action.reset();
      setNote(v);
    },
    canAddNote: note.trim() !== "" && !action.isPending,
    addNote: (event: React.FormEvent) => {
      event.preventDefault();
      run(async () => {
        await tasksApi.addNote(id, note);
        setNote("");
      });
    },
  };
}
