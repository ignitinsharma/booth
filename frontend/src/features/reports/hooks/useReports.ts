"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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

export function useReports() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can } = useMe();
  const range = RANGES.find((r) => r.value === params.get("range"))?.value ?? "7d";
  // keep the last report on screen while another range loads, so the tables don't flash
  const { data, isPending, isPlaceholderData, error, refetch } = useQuery({
    queryKey: ["reports", range],
    queryFn: () => reportsApi.get(range),
    placeholderData: keepPreviousData,
  });

  return {
    ranges: RANGES,
    range,
    setRange: (next: ReportRange) => router.replace(next === "7d" ? pathname : `${pathname}?range=${next}`, { scroll: false }),
    subtitle: data ? `${RANGES.find((r) => r.value === range)?.label} · ${data.date}` : "",
    isLoading: isPending,
    isSwitching: isPlaceholderData,
    error: error?.message ?? "",
    retry: () => refetch(),
    canExport: can("export_data"),
    csv: { booths: reportsApi.csvUrl("booths", range), people: reportsApi.csvUrl("people", range) },
    summary: data?.summary,
    booths: (data?.booths ?? []).map((b) => ({ ...b, health: HEALTH[b.status] })),
    people: (data?.people ?? []).map((p) => ({ ...p, boothsLabel: p.booths.length ? p.booths.join(", ") : "—" })),
  };
}
