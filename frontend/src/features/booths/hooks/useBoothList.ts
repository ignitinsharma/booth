"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { HEALTH } from "@/lib/health";
import { boothsApi } from "../api";
import type { Booth } from "../types";

// URL values match the old Jinja page, so /booths?filter=Critical links keep working
const FILTERS = [
  { value: "All", label: "All" },
  { value: "Good", label: "Good" },
  { value: "Attention", label: "Attention" },
  { value: "Critical", label: "Critical" },
  { value: "Uncovered", label: "No active worker" },
] as const;
const REASON_FILTERS = [
  { value: "NoAssignment", label: "Nobody assigned", reason: "no_assignment" },
  { value: "SeriousIssues", label: "Urgent or high issues", reason: "serious_issues" },
  { value: "OverdueTasks", label: "Overdue tasks", reason: "overdue_tasks" },
  { value: "Inactive3Days", label: "No activity in 3+ days", reason: "inactive_3_days" },
  { value: "NoUpdates7Days", label: "No daily update in 7 days", reason: "no_updates_7_days" },
] as const;
export type BoothFilter = (typeof FILTERS)[number]["value"] | (typeof REASON_FILTERS)[number]["value"];

function inFilter(b: Booth, filter: BoothFilter) {
  if (filter === "All") return true;
  if (filter === "Uncovered") return !b.covered;
  const reason = REASON_FILTERS.find((item) => item.value === filter);
  if (reason) return b.attention_reasons.includes(reason.reason);
  return b.status === filter.toLowerCase();
}

function matches(b: Booth, q: string) {
  const ql = q.trim().toLowerCase();
  return !ql || String(b.number) === ql || b.village.toLowerCase().includes(ql) || b.people.some((p) => p.toLowerCase().includes(ql));
}

export function useBoothList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { me, can } = useMe();
  const filter = ([...FILTERS, ...REASON_FILTERS].find((f) => f.value === params.get("filter"))?.value ?? "All") as BoothFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");

  const { data, isPending, error, refetch } = useQuery({ queryKey: ["booths"], queryFn: boothsApi.list });

  // keep filter + search in the URL so links and refreshes restore the view
  const sync = (next: { filter?: BoothFilter; q?: string }) => {
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    const sp = new URLSearchParams();
    if (f !== "All") sp.set("filter", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const searched = (data ?? []).filter((b) => matches(b, query)).sort((a, b) => a.number - b.number);
  const shown = searched.filter((b) => inFilter(b, filter));
  const total = data?.length ?? 0;

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    subtitle: me && data ? `${shown.length === total ? plural(total, "booth") : `${shown.length} of ${total} booths`} · ${me.campaign}` : "",
    canImport: can("import_data"),
    canAssign: can("assign_people"),
    filter,
    filters: [...FILTERS, ...(REASON_FILTERS.filter((item) => item.value === filter))].map((f) => ({ ...f, count: data ? searched.filter((b) => inFilter(b, f.value)).length : undefined })),
    setFilter: (f: BoothFilter) => sync({ filter: f }),
    query,
    setQuery: (q: string) => {
      setQuery(q);
      sync({ q });
    },
    isFiltered: filter !== "All" || query.trim() !== "",
    clear: () => {
      setQuery("");
      router.replace(pathname, { scroll: false });
    },
    booths: shown.map((b) => ({
      ...b,
      health: HEALTH[b.status],
      peopleText: b.people.map((p) => p.split(" ")[0]).join(", "),
      electorsText: `${b.electors.toLocaleString("en-IN")} electors`,
      workText: [plural(b.pending_tasks, "open task"), plural(b.open_issues, "issue")].join(" · "),
    })),
  };
}
