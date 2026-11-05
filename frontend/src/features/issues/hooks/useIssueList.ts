"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { ISSUE_KIND, ISSUE_STATUS, PRIORITY } from "@/lib/status";
import { issuesApi } from "../api";
import type { Issue } from "../types";

// URL values match the old Jinja page (?status=active is the default "Needs action")
const FILTERS = [
  { value: "active", label: "Needs action" },
  { value: "open", label: "Open" },
  { value: "ack", label: "Acknowledged" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
] as const;
export type IssueFilter = (typeof FILTERS)[number]["value"];

const isActive = (i: Issue) => i.status === "open" || i.status === "ack";

function inFilter(i: Issue, filter: IssueFilter) {
  if (filter === "all") return true;
  if (filter === "active") return isActive(i);
  return i.status === filter;
}

function matches(i: Issue, q: string) {
  const ql = q.trim().toLowerCase();
  if (/^#\d+$/.test(ql)) return String(i.id) === ql.slice(1); // "#12" means exactly that id
  return (
    !ql ||
    i.text.toLowerCase().includes(ql) ||
    String(i.id) === ql ||
    String(i.booth) === ql ||
    (i.reported_by ?? "").toLowerCase().includes(ql)
  );
}

export function useIssueList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useMe();
  const filter = (FILTERS.find((f) => f.value === params.get("status"))?.value ?? "active") as IssueFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["issues"], queryFn: issuesApi.list });

  const ack = useMutation({
    mutationFn: issuesApi.acknowledge,
    onSuccess: () =>
      Promise.all(["issues", "issue", "dashboard", "nav-counts", "booth", "field-badges", "field-home"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });

  const sync = (next: { filter?: IssueFilter; q?: string }) => {
    const sp = new URLSearchParams();
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    if (f !== "active") sp.set("status", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const all = data ?? [];
  const searched = all.filter((i) => matches(i, query));
  const shown = searched.filter((i) => inFilter(i, filter));
  const summary = data
    ? [
        `${all.filter((i) => isActive(i) && i.priority === "urgent").length} urgent`,
        `${all.filter(isActive).length} need action`,
        `${all.filter((i) => i.status === "resolved" && i.resolved_this_week).length} resolved this week`,
      ].join(" · ")
    : "";

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    subtitle: summary ? `Reported from booths · ${summary}` : "Reported from booths",
    canResolve: can("resolve_issue"),
    canCreateTask: can("create_task"),
    filter,
    filters: FILTERS.map((f) => ({ ...f, count: data ? searched.filter((i) => inFilter(i, f.value)).length : undefined })),
    setFilter: (f: IssueFilter) => sync({ filter: f }),
    query,
    setQuery: (q: string) => {
      setQuery(q);
      sync({ q });
    },
    isFiltered: filter !== "active" || query.trim() !== "",
    clear: () => {
      setQuery("");
      router.replace(pathname, { scroll: false });
    },
    emptyMessage: filter === "active" && !query.trim() ? "No issues need action right now." : "Nothing here.",
    acknowledge: (id: number) => ack.mutate(id),
    acknowledging: ack.isPending ? ack.variables : null,
    ackError: ack.error?.message ?? "",
    issues: shown.map((i) => ({
      ...i,
      statusInfo: ISSUE_STATUS[i.status],
      priorityChip: PRIORITY[i.priority],
      kindLabel: ISSUE_KIND[i.kind] ?? "Other",
      isActive: isActive(i),
    })),
  };
}
