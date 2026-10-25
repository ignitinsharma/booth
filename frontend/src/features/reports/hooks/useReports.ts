"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { useMe } from "@/features/auth/hooks/useMe";
import { HEALTH } from "@/lib/health";
import { reportsApi } from "../api";
import type { ReportRange } from "../types";

// same keys as the old Jinja page (?range=30d), so existing links keep working
const RANGES: { value: ReportRange; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];
const VIEWS: { value: "booths" | "people"; label: string }[] = [
  { value: "booths", label: "Booths" },
  { value: "people", label: "People" },
];

export function useReports() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can } = useMe();
  const range = RANGES.find((r) => r.value === params.get("range"))?.value ?? "7d";
  const view: "booths" | "people" = params.get("view") === "people" ? "people" : "booths";
  const [downloading, setDownloading] = useState<"booths" | "people" | null>(null);
  const downloadingRef = useRef(false);

  const overview = useQuery({
    queryKey: ["reports", range, "overview"],
    queryFn: ({ signal }) => reportsApi.overview(range, signal),
  });
  const booths = useInfiniteQuery({
    queryKey: ["reports", range, "booths", "page"],
    queryFn: ({ pageParam, signal }) => reportsApi.boothPage(range, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: view === "booths",
    staleTime: Infinity,
    gcTime: 0,
  });
  const people = useInfiniteQuery({
    queryKey: ["reports", range, "people", "page"],
    queryFn: ({ pageParam, signal }) => reportsApi.personPage(range, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: view === "people",
    staleTime: Infinity,
    gcTime: 0,
  });

  const fetchBooths = booths.fetchNextPage;
  const fetchPeople = people.fetchNextPage;
  const loadMoreBooths = useCallback(() => { void fetchBooths(); }, [fetchBooths]);
  const loadMorePeople = useCallback(() => { void fetchPeople(); }, [fetchPeople]);

  const navigate = (nextRange: ReportRange, nextView: "booths" | "people") => {
    const sp = new URLSearchParams();
    if (nextRange !== "7d") sp.set("range", nextRange);
    if (nextView !== "booths") sp.set("view", nextView);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false });
  };

  const download = async (kind: "booths" | "people") => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloading(kind);
    try {
      const res = await fetch(reportsApi.csvUrl(kind, range), { credentials: "include" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? "Download failed");
      }
      const filename = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1];
      if (!filename) throw new Error("Download filename missing");
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toastManager.add({ title: "Couldn't download report", description: error instanceof Error ? error.message : "Try again", type: "error" });
    } finally {
      downloadingRef.current = false;
      setDownloading(null);
    }
  };

  const current = view === "booths" ? booths : people;
  const hasRows = view === "booths"
    ? (booths.data?.pages.some((page) => page.items.length > 0) ?? false)
    : (people.data?.pages.some((page) => page.items.length > 0) ?? false);

  return {
    ranges: RANGES,
    range,
    setRange: (next: ReportRange) => navigate(next, view),
    view,
    views: VIEWS,
    setView: (next: "booths" | "people") => navigate(range, next),
    subtitle: `${RANGES.find((r) => r.value === range)?.label} · ${overview.data?.date ?? (overview.error ? "Unavailable" : "Loading…")}`,
    summaryLoading: overview.isPending,
    summaryError: overview.error?.message ?? "",
    retrySummary: () => overview.refetch(),
    isLoading: current.isPending,
    error: current.error?.message ?? "",
    hasRows,
    retry: () => current.data ? current.fetchNextPage() : current.refetch(),
    isFetchingNextPage: current.isFetchingNextPage,
    hasNextPage: current.hasNextPage,
    loadMore: view === "booths" ? loadMoreBooths : loadMorePeople,
    canExport: can("view_reports") && can("export_data"),
    downloading,
    download,
    summary: overview.data?.summary,
    booths: (booths.data?.pages.flatMap((page) => page.items) ?? []).map((b) => ({ ...b, health: HEALTH[b.status] })),
    people: (people.data?.pages.flatMap((page) => page.items) ?? []).map((p) => ({ ...p, boothsLabel: p.booths.length ? p.booths.join(", ") : "—" })),
  };
}
