"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ANNOUNCE_PRIORITY, taskLook } from "@/lib/status";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import { useBoothSwitch } from "./useBoothSwitch";

/** Field Home ("My work"): what to do next, my numbers, my booths and this week. */
export function useFieldHome() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-home"], queryFn: () => fieldApi.home() });
  const booth = useBoothSwitch(data?.booths, data?.booth);
  const q = useOfflineQueue();

  /** Drop a task from Home now; the queue sends the completion (and refetches) when it can. */
  const drop = (id: number) => queryClient.setQueryData<FieldHome>(["field-home"], (old) => old && {
    ...old,
    next_tasks: old.next_tasks.filter((t) => t.id !== id),
    totals: { ...old.totals, open_tasks: Math.max(0, old.totals.open_tasks - 1) },
  });

  const ack = useMutation({
    mutationFn: (id: number) => q.sendOrQueue(fieldActions.ack(id)),
    onSuccess: (res, id) => {
      if (!res.queued) return queryClient.invalidateQueries({ queryKey: ["field-home"] });
      queryClient.setQueryData<FieldHome>(["field-home"], (old) => old && { ...old, announcements: old.announcements.filter((a) => a.id !== id) });
    },
  });

  const complete = useMutation({
    mutationFn: (id: number) => q.sendOrQueue(fieldActions.completeTask(id)),
    onSuccess: (res, id) => {
      if (res.queued) return drop(id);
      void queryClient.invalidateQueries({ queryKey: ["field-home"] });
      void queryClient.invalidateQueries({ queryKey: ["field-tasks"] });
    },
  });

  const rows = data?.booth_rows ?? [];
  const doneSum = rows.reduce((n, r) => n + r.done, 0);
  const totalSum = rows.reduce((n, r) => n + r.total, 0);
  const week = data?.week ?? [];

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    hello: data ? `${data.greeting}, ${data.first_name}` : "",
    covers: data?.covers ? `You cover ${data.covers.toLowerCase()}` : "",
    noBooth: !!data && data.booth_rows.length === 0,

    totals: data
      ? [
          { key: "tasks", label: "Open tasks", value: data.totals.open_tasks, tone: "" },
          { key: "issues", label: "Open issues", value: data.totals.open_issues, tone: data.totals.open_issues > 0 ? "text-danger" : "" },
          { key: "booths", label: "Booths", value: data.totals.booths, tone: "" },
          { key: "streak", label: "Day streak", value: data.totals.streak, tone: data.totals.streak > 0 ? "text-success" : "" },
        ]
      : [],

    // "Up next": my open tasks everywhere, most urgent first (the API already orders them)
    upNext: (data?.next_tasks ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      booth: `Booth ${t.booth}`,
      due: t.due,
      overdue: t.overdue,
      ...taskLook(t),
    })),
    completing: complete.isPending ? complete.variables : null,
    completeError: complete.error?.message ?? "",
    completeTask: (id: number) => complete.mutate(id),

    progress: { done: doneSum, total: totalSum, percent: totalSum ? Math.round((100 * doneSum) / totalSum) : 0 },

    booths: rows.map((b) => {
      const percent = b.total ? Math.round((100 * b.done) / b.total) : 0;
      return {
        id: b.id,
        title: `Booth ${b.number}`,
        village: b.village,
        pending: b.pending,
        openIssues: b.open_issues,
        progressLabel: b.total ? `${b.done} of ${b.total} done` : "No tasks yet",
        percent,
        tone: (percent > 60 ? "green" : "orange") as "green" | "orange",
      };
    }),

    week: week.map((w) => ({ label: w.label, count: w.count })),
    weekMax: Math.max(1, ...week.map((w) => w.count)),

    // tapping a booth makes it the current one and opens its tasks
    switchingTo: booth.isSwitching ? Number(booth.value) : null,
    switchError: booth.error,
    openBooth: (id: number) => booth.switchTo(String(id), () => router.push("/user/tasks")),

    announcements: (data?.announcements ?? []).map((a) => ({ ...a, chip: ANNOUNCE_PRIORITY[a.priority] })),
    acking: ack.isPending ? ack.variables : null,
    ackError: ack.error?.message ?? "",
    acknowledge: (id: number) => ack.mutate(id),
  };
}
