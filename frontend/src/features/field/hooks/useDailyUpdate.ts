"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { fieldActions } from "../api";
import { dailyOptionsQuery } from "../daily-options";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import type { useBoothSwitch } from "./useBoothSwitch";

const NOTES_MAX = 2000;
type Fields = { summary: string; households: string; initialSummary: string; initialHouseholds: string };

function digitsOnly(value: string) {
  return value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

export function useDailyUpdate() {
  const queryClient = useQueryClient();
  // null = the booth the session already holds; selecting a pill changes only this form.
  const [selected, setSelected] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Fields>>({});
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [limitMessages, setLimitMessages] = useState<Record<number, string>>({});
  const submitting = useRef(false);
  const q = useOfflineQueue();
  const queuedIds = q.items.map((item) => {
    const body = item.body && "json" in item.body ? item.body.json : null;
    return item.path === "/m/daily" && typeof body === "object" && body !== null &&
      "booth_id" in body && typeof body.booth_id === "number" ? body.booth_id : null;
  }).filter((id): id is number => id !== null);
  const { data, isPending, error, refetch } = useQuery({
    ...dailyOptionsQuery(selected ?? undefined),
    // switching booth: keep the old booth on screen (dimmed) instead of blanking the form
    placeholderData: (prev) => prev,
  });
  const currentId = selected ?? data?.booth?.id ?? null;
  const b = data?.booths.find((item) => item.id === currentId) ?? null;
  const done = new Set([...(data?.submitted_today ?? []), ...queuedIds, ...savedIds]);
  const remainingCount = (data?.booths ?? []).filter((item) => !done.has(item.id)).length;
  const nextPending = data?.booths.find((item) => !done.has(item.id)) ?? null;
  const e = data?.booth?.id === currentId ? data.existing : null;
  const initial: Fields = {
    summary: e?.summary ?? "", households: String(e?.households_visited ?? 0),
    initialSummary: e?.summary ?? "", initialHouseholds: String(e?.households_visited ?? 0),
  };
  const f = currentId !== null ? drafts[currentId] ?? initial : initial;
  const maximum = b?.electors ?? 9999;
  const dirty = Object.values(drafts).some((draft) => draft.summary !== draft.initialSummary ||
    draft.households !== draft.initialHouseholds);
  // The booth pills only move this form; the session booth does not change.
  const booth: ReturnType<typeof useBoothSwitch> = {
    show: (data?.booths.length ?? 0) > 1,
    items: (data?.booths ?? []).map((item) => ({ value: String(item.id),
      label: `Booth ${item.number}${done.has(item.id) ? queuedIds.includes(item.id) ? " · Queued" : " · Done" : ""}` })),
    value: currentId === null ? "" : String(currentId),
    // true only between picking a booth and its update arriving — not while a cached copy silently refreshes,
    // or the form would go dim and swallow a tap
    isSwitching: selected !== null && data?.booth?.id !== selected,
    error: "",
    switchTo: (v: string) => setSelected(Number(v)),
  };
  const change = (patch: Partial<Fields>) => {
    if (save.isError) save.reset();
    if (currentId !== null) setDrafts((old) => ({ ...old, [currentId]: { ...f, ...patch } }));
  };

  const setHouseholds = (raw: string) => {
    const cleaned = digitsOnly(raw);
    const capped = cleaned && Number(cleaned) > maximum ? String(maximum) : cleaned;
    change({ households: capped });
    if (currentId !== null) setLimitMessages((old) => ({ ...old,
      [currentId]: cleaned !== capped ? `Maximum ${maximum} for this booth.` : "" }));
  };

  const save = useMutation({
    mutationFn: () =>
      q.sendOrQueue(
        fieldActions.daily({ booth_id: currentId!, summary: f.summary.trim(),
          households_visited: Number(f.households || 0) }, b ? `Booth ${b.number}` : "")
      ),
    onSuccess: (res) => {
      if (currentId === null) return;
      const completedId = currentId;
      setDrafts((old) => { const next = { ...old }; delete next[completedId]; return next; });
      if (res.queued) {
        queryClient.setQueryData<FieldHome>(["field-home"], (old) => old &&
          old.booth?.id === completedId ? { ...old, updated_today: true } : old);
      } else setSavedIds((old) => [...old, completedId]);
      const next = data?.booths.find((item) => item.id !== completedId && !done.has(item.id));
      if (next) setSelected(next.id);
      toastManager.add({ title: res.queued ? "Daily update queued" : "Daily update saved",
        description: res.queued ? "It will be sent when you have signal." : `Booth ${b?.number} is done for today.`,
        type: "success" });
      void Promise.all(["field-daily", "field-home", "field-booths"].map((k) =>
        queryClient.invalidateQueries({ queryKey: [k] })));
    },
    onSettled: () => { submitting.current = false; },
  });

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    date: data?.date ?? "",
    noBooth: !!data && !b,
    booth,
    boothLabel: b ? `Booth ${b.number}` : "",
    alreadySent: currentId !== null && done.has(currentId),
    queued: currentId !== null && queuedIds.includes(currentId),
    allDone: !!data?.booths.length && remainingCount === 0,
    nextPending: nextPending ? `Booth ${nextPending.number}` : "",
    selectNext: () => { if (nextPending) setSelected(nextPending.id); },
    doneToday: data?.done_today ?? 0,
    remaining: data && data.booths.length > 1 ? `${remainingCount} still to go today.` : "",

    summary: f.summary,
    setSummary: (summary: string) => change({ summary: summary.slice(0, NOTES_MAX) }),
    notesMax: NOTES_MAX,
    households: f.households,
    maximum,
    limitMessage: currentId === null ? "" : limitMessages[currentId] ?? "",
    setHouseholds,
    blurHouseholds: () => setHouseholds(f.households || "0"),
    addHouseholds: (n: number) => setHouseholds(String(Math.max(0, Math.min(maximum, Number(f.households || 0) + n)))),

    isSaving: save.isPending,
    /** Work in flight — a modal must not close mid-save. */
    isBusy: save.isPending || booth.isSwitching,
    isDirty: dirty,
    saveError: save.error?.message ?? "",
    submitLabel: `Submit for ${b ? `Booth ${b.number}` : "this booth"}`,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      if (!submitting.current && !save.isPending && !booth.isSwitching && currentId !== null && !done.has(currentId)) {
        submitting.current = true;
        save.mutate();
      }
    },
  };
}
