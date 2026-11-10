"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { taskDetailQuery } from "@/features/tasks/task-detail-query";
import { fieldActions } from "../api";
import { fieldTaskDetailQuery } from "../field-task-detail-query";
import { queuedTaskTransition } from "../offline/queue";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import { uploadFile } from "../uploads";
import type { TaskDetail } from "@/features/tasks/types";

const NORMAL = { label: "Normal", tone: "neutral" as const };
// Task detail timestamps are naive UTC from the API.
const isPastDue = (dueAt: string | null | undefined) => !!dueAt && Date.parse(`${dueAt}Z`) < Date.now();

export function useFieldTask(id: number, onCompleted: () => void, mode: "field" | "admin" = "field") {
  const queryClient = useQueryClient();
  const { me } = useMe();
  const detailQuery = mode === "admin" ? taskDetailQuery(id) : fieldTaskDetailQuery(id);
  const { data: t, isPending, error, refetch } = useQuery<TaskDetail>({
    ...detailQuery,
    enabled: Number.isSafeInteger(id) && id > 0 && (mode === "field" || me?.role === "admin"),
  });

  const [note, setNote] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [showHoldStep, setShowHoldStep] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  // upload starts the moment a photo is picked, so "Send update" only attaches it
  const [upload, setUpload] = useState<{ state: "uploading" | "done" | "error"; id?: number; error?: string } | null>(null);
  const seq = useRef(0);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  // object URLs hold the file in memory until revoked
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  // leaving/replacing cancels the in-flight upload instead of leaving it orphaned
  useEffect(() => () => {
    seq.current += 1;
  }, []);
  const pickPhoto = (f: File | null) => {
    const mine = ++seq.current;
    if (update.isError) update.reset();
    setPhoto(f);
    setUpload(null);
    if (!f) return;
    setUpload({ state: "uploading" });
    uploadFile("task_photo", f, { task_id: id })
      .then((up) => {
        if (mine !== seq.current) {
          void api.delete(`/uploads/${up.id}`).catch(() => {});
          return;
        }
        setUpload({ state: "done", id: up.id });
      })
      .catch((e) => {
        if (mine === seq.current) setUpload({ state: "error", error: (e as Error).message });
      });
  };

  // this task, the list and home all show its state
  const refresh = () => Promise.all((mode === "admin"
    ? ["task", "tasks", "booth", "booths", "person", "people", "dashboard", "nav-counts", "issues", "activity"]
    : ["field-task", "field-tasks", "field-home"]
  ).map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  const q = useOfflineQueue();
  const send = (action: Parameters<typeof q.sendOrQueue>[0]) => mode === "admin"
    ? api.post<unknown>(action.path, action.form ?? action.json).then((data) => ({ queued: false as const, data }))
    : q.sendOrQueue(action);
  // set when an action was kept on the phone because there was no signal
  const [savedOffline, setSavedOffline] = useState("");
  const startedLocally = () =>
    queryClient.setQueryData<TaskDetail>(["field-task", id], (old) => (old && old.state === "pending" ? { ...old, state: "progress", status: old.overdue ? "overdue" : "progress" } : old));

  const start = useMutation({
    mutationFn: () => send(fieldActions.startTask(id)),
    onSuccess: (res) => {
      if (!res.queued) return refresh();
      startedLocally();
      setSavedOffline("Saved on your phone. Your leader sees it when signal returns.");
    },
  });
  const update = useMutation({
    mutationFn: () =>
      send(fieldActions.taskUpdate(id, note.trim(), null, upload?.state === "done" ? upload.id : undefined)),
    onSuccess: async (res) => {
      if (res.queued) {
        startedLocally();
        setSavedOffline("Update saved on your phone. It will be sent when signal returns.");
      } else await refresh();
      setNote("");
      setPhoto(null);
      setUpload(null);
      seq.current += 1;
    },
  });
  const complete = useMutation({
    mutationFn: () => send(fieldActions.completeTask(id)),
    onSuccess: async () => {
      // the tasks page refetches on arrival (refresh() marks it stale), so it shows the new state
      if (mode === "admin") await refresh();
      else void refresh();
      onCompleted();
    },
  });
  const hold = useMutation({
    mutationFn: () => send(fieldActions.holdTask(id, holdReason.trim())),
    onSuccess: (res) => {
      setShowHoldStep(false);
      setHoldReason("");
      if (!res.queued) return refresh();
      queryClient.setQueryData<TaskDetail>(["field-task", id], (old) => old && ({ ...old, state: "on_hold", status: "on_hold", overdue: false }));
      setSavedOffline("Hold saved on your phone. Your leader sees it when signal returns.");
    },
  });
  const resume = useMutation({
    mutationFn: () => send(fieldActions.resumeTask(id)),
    onSuccess: (res) => {
      if (!res.queued) return refresh();
      queryClient.setQueryData<TaskDetail>(["field-task", id], (old) => {
        if (!old) return old;
        const overdue = isPastDue(old.due_at);
        return { ...old, state: "progress", status: overdue ? "overdue" : "progress", overdue };
      });
      setSavedOffline("Resume saved on your phone. Your leader sees it when signal returns.");
    },
  });

  const queuedTransition = queuedTaskTransition(mode === "field" ? q.items : [], id);
  const queuedHold = queuedTransition.state === "on_hold";
  const lastHold = t?.events.filter((event) => event.kind === "on_hold").at(-1);
  const effectiveState = queuedTransition.state ?? t?.state;
  const overdue = effectiveState === "on_hold" ? false : queuedTransition.state === "progress" ? isPastDue(t?.due_at) : t?.overdue ?? false;
  const statusKey = queuedHold ? "on_hold" : queuedTransition.state === "progress" ? overdue ? "overdue" : "progress" : t?.status;
  const status = statusKey ? TASK_STATUS[statusKey] : null;
  const uploading = upload?.state === "uploading";
  return {
    isAdmin: mode === "admin",
    isLoading: isPending,
    notFound: !Number.isSafeInteger(id) || id <= 0 || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    task: t && {
      title: t.title,
      instructions: t.instructions || "—",
      chip: PRIORITY[t.priority] ?? NORMAL,
      due: t.due === "—" ? "No due date" : `Due ${t.due}`,
      overdue,
      meta: `Booth ${t.booth_number} · Task #${t.id}`,
      status: status!,
      events: t.events,
    },
    isPendingTask: effectiveState === "pending",
    isOnHold: effectiveState === "on_hold",
    isOpen: !!t && effectiveState !== "done",
    holdInfo: {
      reason: queuedHold ? queuedTransition.reason : lastHold?.note ?? "",
      when: queuedHold
        ? new Date(queuedTransition.at!).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
        : lastHold?.when ?? "Time pending",
    },

    start: () => start.mutate(),
    isStarting: start.isPending,

    note,
    setNote: (v: string) => {
      if (update.isError) update.reset();
      setNote(v);
    },
    photoName: photo?.name ?? "",
    preview,
    setPhoto: pickPhoto,
    isUploading: uploading,
    uploadError: upload?.state === "error" ? upload.error ?? "The photo could not be uploaded." : "",
    // a picked photo must finish uploading first; a failed upload blocks Send until removed or re-picked
    canSend: !uploading && (!photo || upload?.state === "done") && (note.trim() !== "" || !!photo) &&
      !start.isPending && !update.isPending && !complete.isPending && !hold.isPending && !resume.isPending,
    isSending: update.isPending,
    sent: update.isSuccess && !savedOffline,
    savedOffline,
    sendUpdate: (event: React.FormEvent) => {
      event.preventDefault();
      update.mutate();
    },

    completeTask: () => complete.mutate(),
    isCompleting: complete.isPending || complete.isSuccess,
    holdReason,
    setHoldReason: (value: string) => {
      if (hold.isError) hold.reset();
      setHoldReason(value);
    },
    showHoldStep,
    openHoldStep: () => {
      if (hold.isError) hold.reset();
      setShowHoldStep(true);
    },
    cancelHoldStep: () => {
      setShowHoldStep(false);
      setHoldReason("");
      if (hold.isError) hold.reset();
    },
    putOnHold: (event: React.FormEvent) => {
      event.preventDefault();
      hold.mutate();
    },
    isPuttingOnHold: hold.isPending,
    resumeTask: () => resume.mutate(),
    isResuming: resume.isPending,
    isBusy: start.isPending || update.isPending || complete.isPending || hold.isPending || resume.isPending || uploading,
    actionError: (start.error ?? update.error ?? complete.error ?? hold.error ?? resume.error)?.message ?? "",
    reportTaskId: id,
  };
}
