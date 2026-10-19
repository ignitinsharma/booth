"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import type { useBoothSwitch } from "./useBoothSwitch";

export const PROBLEM_OPTIONS: { value: "no" | "yes"; label: string }[] = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes, I'll report it next" },
];

/** Today's update is per booth, so each one is cached on its own ("current" = whichever booth the session holds). */
export const dailyKey = (boothId?: number) => ["field-daily", boothId ?? "current"] as const;

type Fields = { boothId: number; summary: string; households: number; problem: "no" | "yes" };

type Options = {
  /** Modal version: close instead of navigating away after a save. */
  onDone?: () => void;
};

export function useDailyUpdate({ onDone }: Options = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  // null = the booth the session already holds; a pill sets it to that booth's id
  const [selected, setSelected] = useState<number | null>(null);
  const pickedBooth = useRef(false);  // a pill was tapped on this screen (see the unmount guard below)
  const { data, isPending, error, refetch } = useQuery({
    queryKey: dailyKey(selected ?? undefined),
    queryFn: () => fieldApi.daily(selected ?? undefined),
    // switching booth: keep the old booth on screen (dimmed) instead of blanking the form
    placeholderData: (prev) => prev,
  });
  // the booth pills only move this form; the app's current booth follows when a pill is tapped (the GET sets
  // it in the session) and Home is refreshed once on the way out — not on every tap
  const booth: ReturnType<typeof useBoothSwitch> = {
    show: (data?.booths.length ?? 0) > 1,
    items: (data?.booths ?? []).map((b) => ({ value: String(b.id), label: `Booth ${b.number}` })),
    value: selected !== null ? String(selected) : data?.booth ? String(data.booth.id) : "",
    // true only between picking a booth and its update arriving — not while a cached copy silently refreshes,
    // or the form would go dim and swallow a tap
    isSwitching: selected !== null && data?.booth?.id !== selected,
    error: "",
    switchTo: (v: string) => {
      pickedBooth.current = true;
      setSelected(Number(v));
    },
  };
  // edits belong to one booth; switching booth shows that booth's saved update (or a blank form) again
  const [edits, setEdits] = useState<Fields | null>(null);
  const b = data?.booth;
  const e = data?.existing;
  const f: Fields | null = !b
    ? null
    : edits?.boothId === b.id
      ? edits
      : { boothId: b.id, summary: e?.summary ?? "", households: e?.households_visited ?? 0, problem: e?.has_problem ? "yes" : "no" };
  const change = (patch: Partial<Fields>) => {
    if (save.isError) save.reset();
    if (f) setEdits({ ...f, ...patch });
  };

  // Next keeps visited pages alive (Activity): after a successful save, leaving the page resets it,
  // so coming back shows the saved update rather than a stuck "Sending…" (a draft that wasn't sent is kept)
  const resetOnLeave = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => {
    resetOnLeave.current?.();
    resetOnLeave.current = null;
    // tapping a pill moved the session booth, so Home's numbers are stale — refresh them once, on the way out
    if (pickedBooth.current) void queryClient.invalidateQueries({ queryKey: ["field-home"] });
  }, [queryClient]);

  const q = useOfflineQueue();
  const save = useMutation({
    mutationFn: () =>
      q.sendOrQueue(
        fieldActions.daily({ booth_id: f!.boothId, summary: f!.summary.trim(), households_visited: f!.households, has_problem: f!.problem === "yes" }, b ? `Booth ${b.number}` : "")
      ),
    onSuccess: (res) => {
      // saved on the phone: home already shows today's update as done
      if (res.queued) queryClient.setQueryData<FieldHome>(["field-home"], (old) => old && { ...old, updated_today: true });
      resetOnLeave.current = () => {
        save.reset();
        setEdits(null);
      };
      void Promise.all(["field-daily", "field-home", "field-booths"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
      pickedBooth.current = false;  // that save refreshed Home already
      // like the old app: a problem goes straight on to the report form (the modal closes instead)
      if (onDone) onDone();
      else router.push(f!.problem === "yes" ? "/user/report" : "/user");
    },
  });

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    date: data?.date ?? "",
    noBooth: !!data && !b,
    booth,
    boothLabel: b ? `Booth ${b.number}` : "",
    alreadySent: !!e,
    doneToday: data?.done_today ?? 0,
    remaining: data && data.booths.length > 1 ? `One update per booth. ${data.remaining} still to go today.` : "",

    summary: f?.summary ?? "",
    setSummary: (summary: string) => change({ summary }),
    households: f?.households ?? 0,
    setHouseholds: (v: string) => change({ households: Math.max(0, Number.parseInt(v, 10) || 0) }),
    addHouseholds: (n: number) => change({ households: Math.max(0, (f?.households ?? 0) + n) }),
    problem: f?.problem ?? "no",
    setProblem: (problem: "no" | "yes") => change({ problem }),

    isSaving: save.isPending || save.isSuccess,
    /** Work in flight — a modal must not close mid-save. */
    isBusy: save.isPending || booth.isSwitching,
    saveError: save.error?.message ?? "",
    submitLabel: `${e ? "Save" : "Submit"} for ${b ? `Booth ${b.number}` : "this booth"}`,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
  };
}
