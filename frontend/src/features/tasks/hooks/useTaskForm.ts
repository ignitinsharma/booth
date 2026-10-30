"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { useModalStore } from "@/lib/modal-store";
import { taskOptionsQuery, type TaskContext } from "../task-options";
import { tasksApi } from "../api";
import type { Priority } from "../types";

export const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const NOBODY = "none";
type AssignmentMode = "self" | "other";

type Fields = { title: string; boothId: string; assigneeId: string; assignmentMode: AssignmentMode; priority: Priority; dueDate: string; dueTime: string; instructions: string };

export function useTaskForm(context: TaskContext, modalId: number) {
  const { me } = useMe();
  const close = useModalStore((s) => s.close);
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery(taskOptionsQuery(context));

  // Start from the server's pre-fill; only the user's changes are kept in state.
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const p = data?.prefill;
  const startBooth = data?.booths.find((b) => b.id === p?.booth_id) ?? data?.booths[0];
  const f: Fields = {
    title: p?.title ?? "",
    boothId: startBooth ? String(startBooth.id) : "",
    assigneeId: startBooth?.people.some((x) => x.id === p?.assignee_id) ? String(p!.assignee_id) : NOBODY,
    assignmentMode: me?.role === "admin" && p?.assignee_id === me.id ? "self" : "other",
    priority: "normal",
    dueDate: data?.today ?? "",
    dueTime: "18:00",
    instructions: p?.instructions ?? "",
    ...edits,
  };
  const booth = data?.booths.find((b) => String(b.id) === f.boothId);

  const save = useMutation({
    mutationFn: () =>
      tasksApi.create({
        title: f.title,
        booth_id: Number(f.boothId),
        assignee_id: f.assignmentMode === "self" && me?.role === "admin" ? me.id
          : f.assigneeId === NOBODY ? null : Number(f.assigneeId),
        priority: f.priority,
        due_date: f.dueDate,
        due_time: f.dueTime,
        instructions: f.instructions,
        issue_id: p?.issue_id ?? null,
      }),
    onSuccess: () => {
      close(modalId);
      for (const key of ["tasks", "booth", "booths", "person", "people", "dashboard", "nav-counts", "issues", "issue", "task-options"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });

  // any change clears an old error
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    if (save.isError) save.reset();
    setEdits((e) => ({ ...e, [key]: value }));
  };

  return {
    isLoading: isPending,
    loadError: error?.message ?? "",
    retry: () => refetch(),
    noBooths: !!data && data.booths.length === 0,
    fields: f,
    isAdmin: me?.role === "admin",
    assignmentMode: f.assignmentMode,
    setAssignmentMode: (v: AssignmentMode) => {
      if (save.isError) save.reset();
      setEdits((e) => ({ ...e, assignmentMode: v,
        assigneeId: v === "other" && f.assigneeId === String(me?.id) ? NOBODY : f.assigneeId }));
    },
    setTitle: (v: string) => set("title", v),
    setInstructions: (v: string) => set("instructions", v),
    setPriority: (v: Priority) => set("priority", v),
    setDueDate: (v: string) => set("dueDate", v),
    setDueTime: (v: string) => set("dueTime", v),
    setAssignee: (v: string | null) => set("assigneeId", v ?? NOBODY),
    setBooth: (v: string | null) => {
      if (save.isError) save.reset();
      setEdits((e) => ({ ...e, boothId: v ?? "", assigneeId: NOBODY })); // people differ per booth
    },
    // arrays, not objects: objects put number-like keys first and would reorder the options
    boothItems: (data?.booths ?? []).map((b) => ({ value: String(b.id), label: `Booth ${b.number} · ${b.village}` })),
    personItems: [{ value: NOBODY, label: "Unassigned" }, ...(booth?.people ?? []).filter((x) => me?.role !== "admin" || x.id !== me.id).map((x) => ({
      value: String(x.id), label: x.name,
    }))],
    nobodyAtBooth: !!booth && booth.people.every((x) => me?.role === "admin" && x.id === me.id),
    isFollowUp: !!p?.issue_id,
    subtitle: p?.issue_id ? "Follow-up for a reported issue" : "Assigned work shows on their phone immediately",
    canSave: !save.isPending && f.title.trim() !== "" && f.boothId !== "" && (f.assignmentMode !== "self" || me?.role === "admin"),
    isSaving: save.isPending || save.isSuccess,
    saveError: save.error instanceof ApiError && [400, 404, 409, 422].includes(save.error.status)
      ? `This task could not be created with the current booth or assignee. Check the selections and try again. ${save.error.message}`
      : save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
    cancel: () => close(modalId),
  };
}
