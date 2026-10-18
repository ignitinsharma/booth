"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ApiError } from "@/lib/api";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldTasks } from "../types";
import type { TaskDetail } from "@/features/tasks";

const NORMAL = { label: "Normal", tone: "neutral" as const };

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
  const q = useOfflineQueue();
  // set when an action was kept on the phone because there was no signal
  const [savedOffline, setSavedOffline] = useState("");
  const startedLocally = () =>
    queryClient.setQueryData<TaskDetail>(["field-task", id], (old) => (old && old.state === "pending" ? { ...old, state: "progress", status: old.overdue ? "overdue" : "progress" } : old));

  const start = useMutation({
    mutationFn: () => q.sendOrQueue(fieldActions.startTask(id)),
    onSuccess: (res) => {
      if (!res.queued) return refresh();
      startedLocally();
      setSavedOffline("Saved on your phone. Your leader sees it when signal returns.");
    },
  });
  const update = useMutation({
    mutationFn: () => q.sendOrQueue(fieldActions.taskUpdate(id, note.trim(), photo)),
    onSuccess: async (res) => {
      if (res.queued) {
        startedLocally();
        setSavedOffline("Update saved on your phone. It will be sent when signal returns.");
      } else await refresh();
      setNote("");
      setPhoto(null);
    },
  });
  const complete = useMutation({
    mutationFn: () => q.sendOrQueue(fieldActions.completeTask(id)),
    onSuccess: () => {
      // show it as completed (and last, like the server sorts it) right away; the real data follows
      queryClient.setQueryData<FieldTasks>(["field-tasks"], (old) => {
        const done = old?.tasks.find((x) => x.id === id);
        if (!old || !done) return old;
        const updated = { ...done, state: "done" as const, status: "done" as const, overdue: false };
        return { ...old, tasks: [...old.tasks.filter((x) => x.id !== id), updated] };
      });
      void refresh();
      router.push("/user/tasks");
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
    sent: update.isSuccess && !savedOffline,
    savedOffline,
    sendUpdate: (event: React.FormEvent) => {
      event.preventDefault();
      update.mutate();
    },

    completeTask: () => complete.mutate(),
    isCompleting: complete.isPending || complete.isSuccess,
    actionError: (start.error ?? update.error ?? complete.error)?.message ?? "",
    reportHref: `/user/report?task=${id}`,
  };
}
