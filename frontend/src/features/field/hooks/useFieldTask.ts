"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ApiError } from "@/lib/api";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { fieldApi } from "../api";
import type { FieldTasks } from "../types";

const NORMAL = { label: "Normal", className: "bg-surface-soft text-ink-muted" };

export function useFieldTask() {
  const id = Number(useParams<{ id: string }>().id);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: t, isPending, error, refetch } = useQuery({
    queryKey: ["field-task", id],
    queryFn: () => fieldApi.task(id),
    enabled: Number.isInteger(id),
  });

  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  // object URLs hold the file in memory until revoked
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  // this task, the list and home all show its state
  const refresh = () => Promise.all(["field-task", "field-tasks", "field-home"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  const start = useMutation({ mutationFn: () => fieldApi.startTask(id), onSuccess: refresh });
  const update = useMutation({
    mutationFn: () => fieldApi.sendUpdate(id, note.trim(), photo),
    onSuccess: async () => {
      await refresh();
      setNote("");
      setPhoto(null);
    },
  });
  const complete = useMutation({
    mutationFn: () => fieldApi.completeTask(id),
    onSuccess: () => {
      // show it as completed (and last, like the server sorts it) right away; the real data follows
      queryClient.setQueryData<FieldTasks>(["field-tasks"], (old) => {
        const done = old?.tasks.find((x) => x.id === id);
        if (!old || !done) return old;
        const updated = { ...done, state: "done" as const, status: "done" as const, overdue: false };
        return { ...old, tasks: [...old.tasks.filter((x) => x.id !== id), updated] };
      });
      void refresh();
      router.push("/m/tasks");
    },
  });

  const status = t ? TASK_STATUS[t.status] : null;
  return {
    isLoading: isPending,
    notFound: !Number.isInteger(id) || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    task: t && {
      title: t.title,
      instructions: t.instructions || "—",
      chip: PRIORITY[t.priority] ?? NORMAL,
      due: t.due === "—" ? "No due date" : `Due ${t.due}`,
      overdue: t.overdue,
      meta: `Booth ${t.booth_number} · Task #${t.id}`,
      status: status!,
      events: t.events,
    },
    isPendingTask: t?.state === "pending",
    isOpen: !!t && t.state !== "done",

    start: () => start.mutate(),
    isStarting: start.isPending,

    note,
    setNote: (v: string) => {
      if (update.isError) update.reset();
      setNote(v);
    },
    photoName: photo?.name ?? "",
    preview,
    setPhoto: (f: File | null) => {
      if (update.isError) update.reset();
      setPhoto(f);
    },
    canSend: (note.trim() !== "" || !!photo) && !update.isPending,
    isSending: update.isPending,
    sent: update.isSuccess,
    sendUpdate: (event: React.FormEvent) => {
      event.preventDefault();
      update.mutate();
    },

    completeTask: () => complete.mutate(),
    isCompleting: complete.isPending || complete.isSuccess,
    actionError: (start.error ?? update.error ?? complete.error)?.message ?? "",
    reportHref: `/m/report?task=${id}`,
  };
}
