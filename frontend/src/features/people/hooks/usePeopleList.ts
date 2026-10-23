"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { peopleApi } from "../api";
import type { Person } from "../types";

const FILTERS = [
  { value: "All", label: "All" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Unassigned", label: "No booth" },
] as const;
export type PeopleFilter = (typeof FILTERS)[number]["value"];

function inFilter(p: Person, filter: PeopleFilter) {
  if (filter === "Active") return p.is_active;
  if (filter === "Inactive") return !p.is_active;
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
  const { can } = useMe();
  const filter = (FILTERS.find((f) => f.value === params.get("filter"))?.value ?? "All") as PeopleFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["people"], queryFn: peopleApi.list });

  // keep filter + search in the URL so links and refreshes restore the view
  const sync = (next: { filter?: PeopleFilter; q?: string }) => {
    const sp = new URLSearchParams();
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    if (f !== "All") sp.set("filter", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const searched = (data ?? []).filter((p) => matches(p, query));
  const shown = searched.filter((p) => inFilter(p, filter));
  const multi = (data ?? []).filter((p) => p.booths.length > 1).length;

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    subtitle: data ? `${plural(data.length, "person", "people")} · ${multi} cover more than one booth` : "",
    canAssign: can("assign_people"),
    filter,
    filters: FILTERS.map((f) => ({ ...f, count: data ? searched.filter((p) => inFilter(p, f.value)).length : undefined })),
    setFilter: (f: PeopleFilter) => sync({ filter: f }),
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
    people: shown.map((p) => ({
      ...p,
      initials: p.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase(),
      taskPercent: p.tasks_total ? Math.round((100 * p.tasks_done) / p.tasks_total) : 0,
      lastSeenText: p.last_seen === "never" ? "Never signed in" : p.last_seen,
    })),
  };
}
