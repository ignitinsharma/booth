"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useMe } from "@/features/auth/hooks/useMe";
import { useLocation } from "@/hooks/useLocation";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { fieldActions } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import { uploadFile } from "../uploads";
import { reportOptionsQuery } from "../report-options";
import type { ReportInput } from "../types";

export const URGENCY: { value: ReportInput["priority"]; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export function useReportIssue(taskId?: number) {
  const queryClient = useQueryClient();
  const { me } = useMe();
  const isAdmin = me?.role === "admin";
  const { data: o, isPending, error, refetch } = useQuery(reportOptionsQuery(taskId ?? null));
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

  // uploads start on pick / when a recording stops; submitting only attaches their ids
  type Up = { state: "uploading" | "done" | "error"; id?: number; booth?: number; error?: string };
  const [photoUpload, setPhotoUpload] = useState<Up | null>(null);
  const [voiceUpload, setVoiceUpload] = useState<Up | null>(null);
  const photoSeq = useRef(0);
  const voiceSeq = useRef(0);
  const lastVoice = useRef<File | null>(null);
  const boothRef = useRef<number | null>(null);

  const runUpload = (purpose: "issue_photo" | "issue_voice", file: File, booth: number,
                     seq: React.RefObject<number>, set: (u: Up | null) => void) => {
    const mine = ++seq.current;
    set({ state: "uploading" });
    uploadFile(purpose, file, { booth_id: booth })
      .then((up) => {
        if (mine !== seq.current) {
          void api.delete(`/uploads/${up.id}`).catch(() => {}); // replaced or left: don't orphan it
          return;
        }
        set({ state: "done", id: up.id, booth });
      })
      .catch((e) => {
        if (mine === seq.current) set({ state: "error", error: (e as Error).message });
      });
  };

  const boothId = booth ?? o?.booth?.id ?? o?.booths[0]?.id ?? null;
  useEffect(() => {
    boothRef.current = boothId;
  }, [boothId]);
  const kindValue = kind ?? (o?.blocking ? "task_problem" : "problem");

  // Next keeps visited pages alive (Activity): after a report is sent, leaving the page clears it,
  // so coming back shows a fresh form instead of the old "sent" message (an unsent draft is kept)
  const resetOnLeave = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => {
    resetOnLeave.current?.();
    resetOnLeave.current = null;
  }, []);

  const setPhotoAndUpload = (f: File | null) => {
    touched();
    photoSeq.current += 1;
    setPhoto(f);
    setPhotoUpload(null);
    if (!f) return;
    if (!boothId) return setPhotoUpload({ state: "error", error: "Choose a booth first." });
    runUpload("issue_photo", f, boothId, photoSeq, setPhotoUpload);
  };

  // the recorder hands over a file when it stops; upload it right away
  useEffect(() => {
    if (voice.file === lastVoice.current) return;
    lastVoice.current = voice.file;
    voiceSeq.current += 1;
    setVoiceUpload(null);
    if (!voice.file) return;
    const b = boothRef.current;
    if (!b) return setVoiceUpload({ state: "error", error: "Choose a booth first." });
    runUpload("issue_voice", voice.file, b, voiceSeq, setVoiceUpload);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new recording should start an upload
  }, [voice.file]);

  // leaving the page cancels whatever is still uploading
  useEffect(() => () => {
    photoSeq.current += 1;
    voiceSeq.current += 1;
  }, []);

  const send = useMutation({
    mutationFn: async () => {
      // normally the file is already in storage; re-upload only if it is missing or bound to another booth
      const uploaded: { photo?: number; voice?: number } = {};
      const ready = (u: Up | null) => u?.state === "done" && u.id && u.booth === boothId;
      if (photo) {
        if (ready(photoUpload)) uploaded.photo = photoUpload!.id;
        else {
          try {
            uploaded.photo = (await uploadFile("issue_photo", photo, { booth_id: boothId! })).id;
          } catch (e) {
            throw new Error(`The photo could not be uploaded. ${(e as Error).message}`);
          }
        }
      }
      if (voice.file) {
        if (ready(voiceUpload)) uploaded.voice = voiceUpload!.id;
        else {
          try {
            uploaded.voice = (await uploadFile("issue_voice", voice.file, { booth_id: boothId! })).id;
          } catch (e) {
            throw new Error(`The voice note could not be uploaded. ${(e as Error).message}`);
          }
        }
      }
      const action = fieldActions.report({
        booth_id: boothId!,
        kind: kindValue,
        text: text.trim(),
        priority,
        task_id: o?.blocking?.id ?? null,
        latitude: location.coords?.latitude ?? null,
        longitude: location.coords?.longitude ?? null,
        photo: null,
        voice: null,
      }, `Booth ${o?.booths.find((b) => b.id === boothId)?.number ?? ""}`, uploaded);
      return isAdmin
        ? api.post<{ id: number }>(action.path, action.form).then((data) => ({ queued: false as const, data }))
        : q.sendOrQueue<{ id: number }>(action);
    },
    onSuccess: () => {
      resetOnLeave.current = reset;
      return Promise.all(["field-home", "field-badges", "issues", "dashboard", "nav-counts", "booth", "booths", "activity"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })));
    },
  });
  const touched = () => send.isError && send.reset();
  function reset() {
    send.reset();
    photoSeq.current += 1;
    voiceSeq.current += 1;
    lastVoice.current = null;
    setPhotoUpload(null);
    setVoiceUpload(null);
    setText("");
    setPhoto(null);
    voice.clear();
    location.clear();
    setPriority("normal");
    setKind(null);
    setBooth(null);
  }

  return {
    isAdmin,
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    noBooth: !!o && o.booths.length === 0,
    blocking: o?.blocking ? `About task #${o.blocking.id}: ${o.blocking.title}` : "",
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
    setPhoto: setPhotoAndUpload,
    photoUploading: photoUpload?.state === "uploading",
    photoUploadError: photoUpload?.state === "error" ? photoUpload.error ?? "The photo could not be uploaded." : "",
    voiceUploading: voiceUpload?.state === "uploading",
    voiceUploadError: voiceUpload?.state === "error" ? voiceUpload.error ?? "The voice note could not be uploaded." : "",
    voice,
    location,
    locationLabel: location.coords ? `Location added (±${location.coords.accuracy} m)` : "",

    canSend: !!boothId && (!photo || photoUpload?.state === "done") && (!voice.file || voiceUpload?.state === "done")
      && photoUpload?.state !== "uploading" && voiceUpload?.state !== "uploading"
      && (text.trim() !== "" || !!photo || !!voice.file) && !voice.isRecording && !send.isPending,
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
