"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { PRIORITY, TASK_STATUS } from "@/lib/status";
import { tasksApi } from "../api";
import type { Task } from "../types";

// URL values match the old Jinja page (?status=overdue), so existing links keep working
const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "done", label: "Completed" },
  { value: "overdue", label: "Overdue" },
] as const;
export type TaskFilter = (typeof FILTERS)[number]["value"];

function inFilter(t: Task, filter: TaskFilter) {
  if (filter === "all") return true;
  if (filter === "overdue") return t.overdue;
  return t.state === filter; // like the old page: an overdue pending task also counts as pending
}

function matches(t: Task, q: string) {
  const ql = q.trim().toLowerCase();
  if (/^#\d+$/.test(ql)) return String(t.id) === ql.slice(1); // "#12" means exactly that id
  return (
    !ql ||
    t.title.toLowerCase().includes(ql) ||
    String(t.id) === ql ||
    String(t.booth) === ql ||
    (t.assignee ?? "").toLowerCase().includes(ql)
  );
}

export function useTaskList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can } = useMe();
  const filter = (FILTERS.find((f) => f.value === params.get("status"))?.value ?? "all") as TaskFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["tasks"], queryFn: tasksApi.list });

  const sync = (next: { filter?: TaskFilter; q?: string }) => {
    const sp = new URLSearchParams();
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    if (f !== "all") sp.set("status", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const searched = (data ?? []).filter((t) => matches(t, query));
  const shown = searched.filter((t) => inFilter(t, filter));
  const overdue = (data ?? []).filter((t) => t.overdue).length;

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    subtitle: data ? `Across all your booths${overdue ? ` · ${overdue} overdue` : ""}` : "",
    canCreate: can("create_task"),
    filter,
    filters: FILTERS.map((f) => ({ ...f, count: data ? searched.filter((t) => inFilter(t, f.value)).length : undefined })),
    setFilter: (f: TaskFilter) => sync({ filter: f }),
    query,
    setQuery: (q: string) => {
      setQuery(q);
      sync({ q });
    },
    isFiltered: filter !== "all" || query.trim() !== "",
    clear: () => {
      setQuery("");
      router.replace(pathname, { scroll: false });
    },
    tasks: shown.map((t) => ({
      ...t,
      statusInfo: TASK_STATUS[t.status],
      priorityChip: PRIORITY[t.priority],
    })),
  };
}
