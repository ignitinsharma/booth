"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { tasksApi } from "@/features/tasks/api";
import { plural } from "@/lib/format";
import { HEALTH, type Health } from "@/lib/health";
import { PRIORITY } from "@/lib/status";
import { dashboardApi } from "../api";
import type { AttentionBooth } from "../types";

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
  // same query as the Tasks page, so the two share one cache
  const tasks = useQuery({ queryKey: ["tasks"], queryFn: tasksApi.list, enabled: can("create_task") });
  const overdue = (tasks.data ?? []).filter((t) => t.overdue);

  const ready = data && me;
  return {
    isLoading: isPending || !me,
    error: error?.message ?? "",
    retry: () => refetch(),
    title: ready ? `${data.greeting}, ${me.name.split(" ")[0]}` : "",
    subtitle: ready ? `${me.campaign} · ${data.date}` : "",
    canAssignTask: can("create_task"),
    canAssignPeople: can("assign_people"),

    overview: data
      ? [
          { label: "Booths", value: data.booths, href: "/booths" },
          { label: "People", value: data.people, href: "/people" },
          { label: "Activities today", value: data.activities_today },
          { label: "Booths with nobody", value: data.uncovered, href: "/booths?filter=Uncovered", alert: data.uncovered > 0 },
        ]
      : [],

    health: data && {
      total: data.booths,
      uncovered: data.uncovered,
      segments: (Object.keys(HEALTH) as Health[]).map((h) => ({
        label: HEALTH[h].label,
        value: data.health[h],
        color: HEALTH[h].color,
        href: `/booths?filter=${HEALTH[h].label}`,
      })),
    },

    attention: (data?.attention ?? []).map((b) => ({
      id: b.id,
      key: `B-${b.number}`,
      title: b.village,
      detail: attentionDetail(b),
      score: b.score,
      health: HEALTH[b.status],
    })),

    issues: data
      ? [
          { label: "Urgent", value: data.issues.urgent, tone: "danger" as const, href: "/issues" },
          { label: "Open", value: data.issues.open, tone: "warning" as const, href: "/issues?status=open" },
          { label: "Resolved this week", value: data.issues.resolved, tone: "success" as const, href: "/issues?status=resolved" },
        ]
      : [],

    showOverdue: can("create_task"),
    overdueLoading: tasks.isPending,
    overdueCount: overdue.length,
    overdue: overdue.slice(0, 5).map((t) => ({
      id: t.id,
      title: t.title,
      booth: `Booth ${t.booth}`,
      assignee: t.assignee ?? "Unassigned",
      due: t.due,
      priority: PRIORITY[t.priority],
    })),

    feed: data?.feed ?? [],
  };
}
