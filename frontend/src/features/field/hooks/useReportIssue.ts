"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "@/hooks/useLocation";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import { uploadFile } from "../uploads";
import type { ReportInput } from "../types";

export const URGENCY: { value: ReportInput["priority"]; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export function useReportIssue() {
  const queryClient = useQueryClient();
  const task = Number(useSearchParams().get("task")) || null;
  const { data: o, isPending, error, refetch } = useQuery({ queryKey: ["field-report-options", task], queryFn: () => fieldApi.reportOptions(task) });
  const voice = useVoiceRecorder();
  const q = useOfflineQueue();
  const location = useLocation();

  // null = use the default from the server (the blocking task's booth, else the current booth)
  const [booth, setBooth] = useState<number | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [priority, setPriority] = useState<ReportInput["priority"]>("normal");
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const boothId = booth ?? o?.booth?.id ?? o?.booths[0]?.id ?? null;
  const kindValue = kind ?? (o?.blocking ? "task_problem" : "problem");

  // Next keeps visited pages alive (Activity): after a report is sent, leaving the page clears it,
  // so coming back shows a fresh form instead of the old "sent" message (an unsent draft is kept)
  const resetOnLeave = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => {
    resetOnLeave.current?.();
    resetOnLeave.current = null;
  }, []);

  const send = useMutation({
    mutationFn: async () => {
      // upload first, then create the issue with ids only — a failed file must not leave a half-report
      const uploaded: { photo?: number; voice?: number } = {};
      if (photo) {
        try {
          uploaded.photo = (await uploadFile("issue_photo", photo, { booth_id: boothId! })).id;
        } catch (e) {
          throw new Error(`The photo could not be uploaded. ${(e as Error).message}`);
        }
      }
      if (voice.file) {
        try {
          uploaded.voice = (await uploadFile("issue_voice", voice.file, { booth_id: boothId! })).id;
        } catch (e) {
          throw new Error(`The voice note could not be uploaded. ${(e as Error).message}`);
        }
      }
      return q.sendOrQueue<{ id: number }>(fieldActions.report({
        booth_id: boothId!,
        kind: kindValue,
        text: text.trim(),
        priority,
        task_id: o?.blocking?.id ?? null,
        latitude: location.coords?.latitude ?? null,
        longitude: location.coords?.longitude ?? null,
        photo: null,
        voice: null,
      }, `Booth ${o?.booths.find((b) => b.id === boothId)?.number ?? ""}`, uploaded));
    },
    onSuccess: () => {
      resetOnLeave.current = reset;
      return queryClient.invalidateQueries({ queryKey: ["field-home"] });
    },
  });
  const touched = () => send.isError && send.reset();
  function reset() {
    send.reset();
    setText("");
    setPhoto(null);
    voice.clear();
    location.clear();
    setPriority("normal");
    setKind(null);
    setBooth(null);
  }

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    noBooth: !!o && o.booths.length === 0,
    blocking: o?.blocking ? `About task #${o.blocking.id}: ${o.blocking.title}` : "",
    backHref: o?.blocking ? `/user/tasks/${o.blocking.id}` : "/user",
    backLabel: o?.blocking ? `Task #${o.blocking.id}` : "Home",

    boothItems: (o?.booths ?? []).map((b) => ({ value: String(b.id), label: `Booth ${b.number}` })),
    booth: boothId ? String(boothId) : "",
    setBooth: (v: string) => setBooth(Number(v)),
    kindItems: o?.kinds ?? [],
    kind: kindValue,
    setKind,
    priority,
    setPriority,
    text,
    setText: (v: string) => {
      touched();
      setText(v);
    },

    photoPreview: preview,
    setPhoto: (f: File | null) => {
      touched();
      setPhoto(f);
    },
    voice,
    location,
    locationLabel: location.coords ? `Location added (±${location.coords.accuracy} m)` : "",

    canSend: !!boothId && (text.trim() !== "" || !!photo || !!voice.file) && !voice.isRecording && !send.isPending,
    isSending: send.isPending,
    sendError: send.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      send.mutate();
    },
    sentId: send.data && !send.data.queued ? send.data.data.id : null,
    // no signal: kept on the phone, sent when signal returns (no issue number yet)
    savedOffline: !!send.data?.queued,
    reportAnother: reset,
  };
}
