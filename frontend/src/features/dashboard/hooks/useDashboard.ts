"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth";
import { plural } from "@/lib/format";
import { dashboardApi } from "../api";
import type { AttentionBooth, Health } from "../types";

export const HEALTH_COLOR: Record<Health, string> = {
  good: "var(--color-data-green)",
  attention: "var(--color-data-orange)",
  critical: "var(--color-data-red)",
};

const HEALTH_LABEL: Record<Health, string> = { good: "Good", attention: "Attention", critical: "Critical" };

function attentionDetail(b: AttentionBooth) {
  return [
    !b.covered && "Nobody assigned",
    b.open_issues > 0 && plural(b.open_issues, "open issue"),
    b.overdue > 0 && plural(b.overdue, "overdue task"),
    b.last_activity === "never" ? "No activity yet" : `Active ${b.last_activity}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function useDashboard() {
  const { me, can } = useMe();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: dashboardApi.get,
    refetchInterval: 30_000, // keeps the live activity feed fresh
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
    stats: data && { booths: data.booths, people: data.people, activitiesToday: data.activities_today },
    health: data && {
      total: data.booths,
      uncovered: data.uncovered,
      segments: (Object.keys(HEALTH_LABEL) as Health[]).map((h) => ({
        label: HEALTH_LABEL[h],
        value: data.health[h],
        color: HEALTH_COLOR[h],
        href: `/booths?filter=${HEALTH_LABEL[h]}`,
      })),
    },
    attention: data?.attention.map((b) => ({ ...b, detail: attentionDetail(b), color: HEALTH_COLOR[b.status] })) ?? [],
    issues: data?.issues,
    feed: data?.feed ?? [],
  };
}
