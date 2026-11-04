"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { dashboardApi } from "../api";

export function useDashboard() {
  const { me, can } = useMe();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: dashboardApi.get,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const ready = data && me;
  return {
    isLoading: isPending || !me,
    error: error?.message ?? "",
    retry: () => refetch(),
    title: ready ? `${data.greeting}, ${me.name.split(" ")[0]}` : "",
    subtitle: ready ? `${me.campaign} · ${data.date}` : "",
    canAssignTask: can("create_task"),
    canAssignPeople: can("assign_people"),
    summaryEnabled: me?.summary_enabled === true,

    overview: data
      ? [
          { label: "Booths", value: data.booths, href: "/booths" },
          { label: "People", value: data.people, href: "/people" },
          { label: "Activities today", value: data.activities_today },
          { label: "Open issues", value: data.issues.open, href: "/issues?status=open" },
        ]
      : [],

    boothMap: data && { booths: data.booth_map, counts: data.health },
  };
}
