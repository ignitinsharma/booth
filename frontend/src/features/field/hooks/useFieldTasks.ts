"use client";
import { useQuery } from "@tanstack/react-query";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { fieldApi } from "../api";
import type { FieldTask } from "../types";
import { useBoothSwitch } from "./useBoothSwitch";

const PRIORITY_EDGE = { normal: "var(--color-ink-subtle)", high: "var(--color-data-orange)", urgent: "var(--color-data-red)" };
const NORMAL = { label: "Normal", className: "bg-surface-soft text-ink-muted" };

/** Same rule as the old field list: done and overdue show their status, everything else its priority. */
function look(t: FieldTask) {
  if (t.status === "done" || t.status === "overdue") {
    const s = TASK_STATUS[t.status];
    return { edge: s.color, chip: { label: s.label, className: t.status === "done" ? "bg-tint-mint text-data-green" : "bg-tint-peach text-data-red" } };
  }
  return { edge: PRIORITY_EDGE[t.priority], chip: PRIORITY[t.priority] ?? NORMAL };
}

export function useFieldTasks() {
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-tasks"], queryFn: fieldApi.tasks });
  const booth = useBoothSwitch(data?.booths, data?.booth);
  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    booth,
    noBooth: !!data && !data.booth,
    boothLabel: data?.booth ? `Booth ${data.booth.number} · ${data.booth.village}` : "",
    tasks: (data?.tasks ?? []).map((t) => ({
      ...t,
      ...look(t),
      done: t.status === "done",
      sub: `Task #${t.id}${t.state === "progress" ? " · in progress" : ""}`,
    })),
  };
}
