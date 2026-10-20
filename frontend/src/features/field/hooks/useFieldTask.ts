"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { api, ApiError } from "@/lib/api";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import { uploadFile } from "../uploads";
import type { TaskDetail } from "@/features/tasks/types";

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
  const refresh = () => Promise.all(["field-task", "field-tasks", "field-home"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  const q = useOfflineQueue();
  // this task's report modal: has its options (and the blocking banner) ready before the click lands
  const warmReport = usePrefetchOnIntent(["field-report-options", id], () => fieldApi.reportOptions(id));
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
    mutationFn: () =>
      q.sendOrQueue(fieldActions.taskUpdate(id, note.trim(), null, upload?.state === "done" ? upload.id : undefined)),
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
    mutationFn: () => q.sendOrQueue(fieldActions.completeTask(id)),
    onSuccess: () => {
      // the tasks page refetches on arrival (refresh() marks it stale), so it shows the new state
      void refresh();
      router.push("/user/tasks");
    },
  });

  const status = t ? TASK_STATUS[t.status] : null;
  const uploading = upload?.state === "uploading";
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
    setPhoto: pickPhoto,
    isUploading: uploading,
    uploadError: upload?.state === "error" ? upload.error ?? "The photo could not be uploaded." : "",
    // a picked photo must finish uploading first; a failed upload blocks Send until removed or re-picked
    canSend: !uploading && (!photo || upload?.state === "done") && (note.trim() !== "" || !!photo) && !update.isPending,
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
    // the report modal would otherwise wait for its options (and the blocking task) on the way open
    warmReport,
  };
}
