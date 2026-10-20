"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Flame, ListTodo } from "lucide-react";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import type { TaskBucket } from "@/lib/status";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import { dailyKey } from "./useDailyUpdate";

/** How long "Marked done" waits for an Undo before it is really sent. */
const HOLD = 5000;

/** Field Home ("My work"): what to do next, my numbers, my booths and this week. */
export function useFieldHome() {
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-home"], queryFn: () => fieldApi.home() });
  const q = useOfflineQueue();
  // the two buttons in the header open modals; fetch their data while the pointer is still on the way
  const warmReport = usePrefetchOnIntent(["field-report-options", null], () => fieldApi.reportOptions(null));
  const warmDaily = usePrefetchOnIntent(dailyKey(), () => fieldApi.daily());
  const [marked, setMarked] = useState<number[]>([]);  // rows sitting in the Undo window
  const timers = useRef(new Map<number, number>());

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
    // take the row away at once; a failure puts it back when the refetch lands
    onMutate: (id) => { setMarked((ids) => ids.filter((x) => x !== id)); drop(id); },
    onError: () => { void queryClient.invalidateQueries({ queryKey: ["field-home"] }); void queryClient.invalidateQueries({ queryKey: ["field-tasks"] }); },
    onSuccess: (res) => {
      if (res.queued) return;
      void queryClient.invalidateQueries({ queryKey: ["field-home"] });
      void queryClient.invalidateQueries({ queryKey: ["field-tasks"] });
    },
  });
  const send = complete.mutate;

  /** Send the completion for a row that has been waiting. */
  const commit = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) window.clearTimeout(t);
    timers.current.delete(id);
    send(id);
  }, [send]);

  const markDone = useCallback((id: number) => {
    setMarked((ids) => (ids.includes(id) ? ids : [...ids, id]));
    if (!timers.current.has(id)) timers.current.set(id, window.setTimeout(() => commit(id), HOLD));
  }, [commit]);

  const undo = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) window.clearTimeout(t);
    timers.current.delete(id);
    setMarked((ids) => ids.filter((x) => x !== id));
  }, []);

  // Leaving Home still sends what was marked done, rather than losing it
  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach((_, id) => send(id)); pending.clear(); };
  }, [send]);

  const rows = data?.booth_rows ?? [];

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    hello: data ? `${data.greeting}, ${data.first_name}` : "",
    covers: data?.covers ?? "",
    noBooth: !!data && data.booth_rows.length === 0,
    warmReport,
    warmDaily,

    // one quiet line under the greeting: what needs attention now
    status: (() => {
      if (!data) return "";
      const t = data.totals;
      const bits = t.overdue > 0
        ? [`${t.overdue} ${t.overdue === 1 ? "task" : "tasks"} overdue`]
        : t.open_tasks > 0 ? [`${t.open_tasks} open ${t.open_tasks === 1 ? "task" : "tasks"}`] : [];
      if (t.open_issues > 0) bits.push(`${t.open_issues} open ${t.open_issues === 1 ? "issue" : "issues"}`);
      return bits.join(" · ") || "You're all caught up.";
    })(),

    tiles: data
      ? [
          { key: "tasks", label: "Open tasks", value: data.totals.open_tasks, icon: ListTodo, href: "/user/tasks" },
          { key: "issues", label: "Open issues", value: data.totals.open_issues, icon: AlertCircle, tone: data.totals.open_issues > 0 ? "danger" as const : "default" as const },
          { key: "streak", label: "Day streak", value: data.totals.streak, icon: Flame, hint: data.totals.streak === 0 ? "Submit a daily update to start your streak" : undefined },
        ]
      : [],

    // "Up next": the three most urgent of my open tasks (the API already orders them)
    upNext: (data?.next_tasks ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      taskNumber: t.id,
      due: t.due,
      bucket: (marked.includes(t.id) ? "completed" : t.overdue ? "overdue" : "upcoming") as TaskBucket,
      marked: marked.includes(t.id),
    })),
    more: Math.max(0, (data?.totals.open_tasks ?? 0) - (data?.next_tasks.length ?? 0)),
    markDone,
    undo,
    completeError: complete.error?.message ?? "",

    booths: rows.map((b) => ({
      id: b.id,
      number: b.number,
      village: b.village,
      href: `/user/tasks#booth-${b.number}`,
      pending: b.pending,
      openIssues: b.open_issues,
      progressLabel: b.total ? `${b.done} of ${b.total} done` : "No tasks yet",
      percent: b.total ? Math.round((100 * b.done) / b.total) : 0,
    })),

    issues: data?.recent_issues ?? [],
    week: data?.week ?? [],

    announcements: (data?.announcements ?? []).map((a) => ({ ...a, chip: ANNOUNCE_PRIORITY[a.priority] })),
    acking: ack.isPending ? ack.variables : null,
    ackError: ack.error?.message ?? "",
    acknowledge: (id: number) => ack.mutate(id),
  };
}
