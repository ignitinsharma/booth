"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import { useBoothSwitch } from "./useBoothSwitch";

export const PROBLEM_OPTIONS: { value: "no" | "yes"; label: string }[] = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes, I'll report it next" },
];

type Fields = { boothId: number; summary: string; households: number; problem: "no" | "yes" };

type Options = {
  /** Modal version: take over after a save (close, then maybe go on to the report form). */
  onDone?: (result: { problem: "no" | "yes" }) => void;
};

export function useDailyUpdate({ onDone }: Options = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-daily"], queryFn: fieldApi.daily });
  const booth = useBoothSwitch(data?.booths, data?.booth);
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
  }, []);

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
      // like the old app: a problem goes straight on to the report form
      if (onDone) onDone({ problem: f!.problem });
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
