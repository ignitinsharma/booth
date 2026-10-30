"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { peopleApi } from "../api";
import type { Person } from "../types";

const FILTERS = [
  { value: "Active", label: "Active" },
  { value: "Deactivated", label: "Deactivated" },
  { value: "All", label: "All" },
  { value: "Unassigned", label: "No booth" },
] as const;
export type PeopleFilter = (typeof FILTERS)[number]["value"];

function inFilter(p: Person, filter: PeopleFilter) {
  if (filter === "Active") return p.is_active;
  if (filter === "Deactivated") return !p.is_active;
  if (filter === "Unassigned") return p.is_active && p.booths.length === 0;
  return true;
}

function matches(p: Person, q: string) {
  const ql = q.trim().toLowerCase();
  return !ql || p.name.toLowerCase().includes(ql) || p.phone.includes(ql.replace(/\D/g, "") || ql);
}

export function usePeopleList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useMe();
  const filter = (params.get("filter") === "Inactive" ? "Deactivated" : FILTERS.find((f) => f.value === params.get("filter"))?.value ?? "Active") as PeopleFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["people"], queryFn: peopleApi.list });
  const counts = useQuery({ queryKey: ["people", "status-counts"], queryFn: peopleApi.statusCounts });
  const toggle = useMutation({
    mutationFn: peopleApi.toggleActive,
    onSuccess: async () => {
      setConfirmId(null);
      await Promise.all(["people", "admin-users", "dashboard", "booths", "nav-counts"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    },
  });

  // keep filter + search in the URL so links and refreshes restore the view
  const sync = (next: { filter?: PeopleFilter; q?: string }) => {
    const sp = new URLSearchParams();
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    if (f !== "Active") sp.set("filter", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const searched = (data ?? []).filter((p) => matches(p, query));
  const shown = searched.filter((p) => inFilter(p, filter));
  const statusTotal = filter === "Active" ? counts.data?.active : filter === "Deactivated" ? counts.data?.deactivated
    : filter === "Unassigned" ? counts.data?.unassigned_active
      : counts.data ? counts.data.active + counts.data.deactivated : undefined;

  return {
    isLoading: isPending || counts.isPending,
    error: error?.message ?? counts.error?.message ?? "",
    retry: () => { void refetch(); void counts.refetch(); },
    subtitle: statusTotal !== undefined ? plural(statusTotal, "person", "people") : "",
    statusLabel: filter === "Deactivated" ? "Deactivated" : filter === "All" ? "All statuses" : "Active",
    canAssign: can("assign_people"),
    filter,
    filters: FILTERS.map((f) => ({ ...f, count: f.value === "Active" ? counts.data?.active
      : f.value === "Deactivated" ? counts.data?.deactivated
        : f.value === "Unassigned" ? counts.data?.unassigned_active
          : counts.data ? counts.data.active + counts.data.deactivated : undefined })),
    setFilter: (f: PeopleFilter) => sync({ filter: f }),
    query,
    setQuery: (q: string) => {
      setQuery(q);
      sync({ q });
    },
    isFiltered: filter !== "Active" || query.trim() !== "",
    clear: () => {
      setQuery("");
      router.replace(pathname, { scroll: false });
    },
    people: shown.map((p) => ({
      ...p,
      initials: p.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase(),
      taskPercent: p.tasks_total ? Math.round((100 * p.tasks_done) / p.tasks_total) : 0,
      lastSeenText: p.last_seen === "never" ? "Never signed in" : p.last_seen,
    })),
    confirm: (data ?? []).find((p) => p.id === confirmId) ?? null,
    askToggle: (id: number) => { toggle.reset(); setConfirmId(id); },
    closeConfirm: () => setConfirmId(null),
    toggleActive: () => { if (confirmId !== null) toggle.mutate(confirmId); },
    actionError: toggle.error?.message ?? "",
    actionBusy: toggle.isPending,
  };
}
