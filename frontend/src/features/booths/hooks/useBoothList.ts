"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { HEALTH } from "@/lib/health";
import { boothsApi } from "../api";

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

export function useBoothList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { me, can } = useMe();
  const filter = ([...FILTERS, ...REASON_FILTERS].find((f) => f.value === params.get("filter"))?.value ?? "All") as BoothFilter;
  const [query, setQuery] = useState(params.get("q") ?? "");

  const pages = useInfiniteQuery({
    queryKey: ["booths", "page", filter, query.trim()],
    queryFn: ({ pageParam, signal }) => boothsApi.page(filter, query.trim(), pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    staleTime: 0,
    gcTime: 3 * 60_000,
  });
  const fetchNextPage = pages.fetchNextPage;
  const loadMore = useCallback(() => {
    if (pages.hasNextPage && !pages.isFetching) void fetchNextPage();
  }, [fetchNextPage, pages.hasNextPage, pages.isFetching]);

  // keep filter + search in the URL so links and refreshes restore the view
  const sync = (next: { filter?: BoothFilter; q?: string }) => {
    const f = next.filter ?? filter;
    const q = (next.q ?? query).trim();
    const sp = new URLSearchParams();
    if (f !== "All") sp.set("filter", f);
    if (q) sp.set("q", q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const first = pages.data?.pages[0];
  const shown = pages.data?.pages.flatMap((page) => page.items) ?? [];
  const total = first?.total ?? 0;

  return {
    isLoading: pages.isPending,
    error: pages.error?.message ?? "",
    hasRows: shown.length > 0,
    retry: () => first ? pages.fetchNextPage() : pages.refetch(),
    isFetchingNextPage: pages.isFetchingNextPage,
    loadMore,
    hasNextPage: pages.hasNextPage,
    subtitle: me && first ? `${first.filtered_total === total ? plural(total, "booth") : `${first.filtered_total} of ${total} booths`} · ${me.campaign}` : "",
    canImport: can("import_data"),
    canAssign: can("assign_people"),
    filter,
    filters: [...FILTERS, ...REASON_FILTERS.filter((item) => item.value === filter)].map((f) => ({
      ...f,
      count: first ? f.value in first.counts ? first.counts[f.value] : first.filtered_total : undefined,
    })),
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
