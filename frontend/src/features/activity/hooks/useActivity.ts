"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { useMe } from "@/features/auth/hooks/useMe";
import { downloadCsv } from "@/features/reports/api";
import { activityApi } from "../api";
import type { ActivityFilters, ActivityKind } from "../types";

const KINDS: { value: "all" | ActivityKind; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "update", label: "Daily updates" },
  { value: "task", label: "Tasks" },
  { value: "issue", label: "Issues" },
  { value: "assign", label: "Assignments" },
  { value: "message", label: "Messages" },
  { value: "admin", label: "Admin" },
  { value: "info", label: "Other" },
];

function earlier(day: string, count: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

export function useActivity() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { me, can } = useMe();
  const enabled = !!me && me.role !== "field";
  const [boothSearch, setBoothSearch] = useState("");
  const [downloading, setDownloading] = useState(false);
  const downloadingRef = useRef(false);
  const fetchingNextRef = useRef(false);
  const kind = KINDS.find((item) => item.value === params.get("kind"))?.value ?? "all";
  const view = params.get("view") === "table" ? "table" : "feed";
  const order = params.get("order") === "asc" ? "asc" : "desc";
  const filters: ActivityFilters = {
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
    booth_id: Number(params.get("booth_id")) || undefined,
    person_id: Number(params.get("person_id")) || undefined,
    kind: kind === "all" ? undefined : kind,
    order,
  };
  const pages = useInfiniteQuery({
    queryKey: ["activity", filters],
    queryFn: ({ pageParam, signal }) => activityApi.page(filters, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled,
    staleTime: 0,
    gcTime: 3 * 60_000,
  });
  const options = useQuery({ queryKey: ["activity", "options"], queryFn: activityApi.options, enabled });
  const fetchNextPage = pages.fetchNextPage;
  const loadMore = useCallback(() => {
    if (!pages.hasNextPage || pages.isFetching || fetchingNextRef.current) return;
    fetchingNextRef.current = true;
    void fetchNextPage().finally(() => { fetchingNextRef.current = false; });
  }, [fetchNextPage, pages.hasNextPage, pages.isFetching]);

  const updateUrl = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  };
  const personActivityHref = (personId: number) => {
    const next = new URLSearchParams(params.toString());
    next.set("person_id", String(personId));
    return `${pathname}?${next}`;
  };
  const first = pages.data?.pages[0];
  const from = filters.from ?? first?.start_date ?? "";
  const to = filters.to ?? first?.end_date ?? "";
  const preset = from && to && from === to ? "1" : from && to && from === earlier(to, 6)
    ? "7" : from && to && from === earlier(to, 29) ? "30" : "custom";
  const download = async () => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloading(true);
    try {
      await downloadCsv(activityApi.csvUrl(filters));
    } catch (error) {
      toastManager.add({ title: "Couldn't download activity", description: error instanceof Error ? error.message : "Try again", type: "error" });
    } finally {
      downloadingRef.current = false;
      setDownloading(false);
    }
  };
  const allBooths = options.data?.booths ?? [];
  const boothOptions = allBooths.filter((item) =>
    item.label.toLowerCase().includes(boothSearch.toLowerCase()) || item.id === filters.booth_id);
  const items = pages.data?.pages.flatMap((page) => page.items) ?? [];
  const days = new Map<string, typeof items>();
  for (const item of items) days.set(item.day, [...(days.get(item.day) ?? []), item]);
  const boothItems = [{ value: "all", label: "All booths" },
    ...boothOptions.map((item) => ({ value: String(item.id), label: item.label }))];
  const personItems = [{ value: "all", label: "All people" },
    ...(options.data?.people ?? []).map((item) => ({ value: String(item.id), label: item.label }))];

  return {
    from, to, preset,
    setFrom: (value: string) => updateUrl({ from: value || null }),
    setTo: (value: string) => updateUrl({ to: value || null }),
    setPreset: (days: number) => {
      if (to) updateUrl({ from: earlier(to, days - 1), to });
    },
    boothSearch, setBoothSearch, boothItems, personItems,
    optionsError: options.error?.message ?? "",
    boothId: filters.booth_id ? String(filters.booth_id) : "all",
    setBooth: (value: string) => updateUrl({ booth_id: value === "all" ? null : value }),
    personId: filters.person_id ? String(filters.person_id) : "all",
    setPerson: (value: string) => updateUrl({ person_id: value === "all" ? null : value }),
    kind, kinds: KINDS,
    setKind: (value: "all" | ActivityKind) => updateUrl({ kind: value === "all" ? null : value }),
    view: view as "feed" | "table",
    setView: (value: "feed" | "table") => updateUrl({ view: value === "feed" ? null : value }),
    order,
    setOrder: (value: "asc" | "desc") => updateUrl({ order: value === "desc" ? null : value }),
    isLoading: pages.isPending,
    error: pages.error?.message ?? "",
    retry: () => first ? pages.fetchNextPage() : pages.refetch(),
    hasRows: (pages.data?.pages.some((page) => page.items.length > 0) ?? false),
    items, days: [...days], personActivityHref,
    stats: first?.stats,
    hasNextPage: pages.hasNextPage,
    isFetchingNextPage: pages.isFetchingNextPage,
    loadMore,
    canExport: can("view_audit") && can("export_data"),
    downloading,
    download,
  };
}
