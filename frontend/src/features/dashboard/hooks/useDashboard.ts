"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { tasksApi } from "@/features/tasks/api";
import { announcementsApi } from "@/features/announcements/api";
import { HEALTH, type Health } from "@/lib/health";
import { PRIORITY } from "@/lib/status";
import { dashboardApi } from "../api";
import type { Dashboard } from "../types";

const REASONS: Record<Dashboard["reason_groups"][number]["reason"], { label: string; filter: string; severity: "danger" | "warning" }> = {
  no_assignment: { label: "nobody assigned", filter: "NoAssignment", severity: "danger" },
  serious_issues: { label: "urgent or high issues", filter: "SeriousIssues", severity: "danger" },
  overdue_tasks: { label: "overdue tasks", filter: "OverdueTasks", severity: "warning" },
  inactive_3_days: { label: "no activity in 3+ days", filter: "Inactive3Days", severity: "warning" },
  no_updates_7_days: { label: "no daily update in 7 days", filter: "NoUpdates7Days", severity: "warning" },
};

const CAUSES: Record<NonNullable<Dashboard["critical_leading_cause"]>["component"], string> = {
  activity: "activity has been sparse",
  tasks: "tasks are unfinished or late",
  issues: "issues remain open",
  coverage: "nobody is assigned",
  updates: "daily updates are missing",
};

export function useDashboard() {
  const { me, can } = useMe();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: dashboardApi.get,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const announcements = useQuery({ queryKey: ["announcements", "dashboard"], queryFn: () => announcementsApi.list(3) });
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
    summaryEnabled: me?.summary_enabled === true,

    overview: data
      ? [
          { label: "Booths", value: data.booths, href: "/booths" },
          { label: "People", value: data.people, href: "/people" },
          { label: "Activities today", value: data.activities_today },
          { label: "Open issues", value: data.issues.open, href: "/issues?status=open" },
        ]
      : [],

    health: data && {
      total: data.booths,
      uncovered: data.uncovered,
      segments: (Object.keys(HEALTH) as Health[]).map((h) => ({
        label: h === "attention" ? "Needs attention" : HEALTH[h].label,
        value: data.health[h],
        color: h === "good" ? "var(--color-success)" : h === "attention" ? "var(--color-warning)" : "var(--color-danger)",
        href: `/booths?filter=${HEALTH[h].label}`,
        percentage: data.booths ? Math.round(100 * data.health[h] / data.booths) : 0,
      })),
      leadingCause: data.critical_leading_cause && {
        text: `The largest source of lost points across Critical booths is that ${CAUSES[data.critical_leading_cause.component]} (${data.critical_leading_cause.affected} of ${data.critical_leading_cause.total}, ${Math.round(100 * data.critical_leading_cause.affected / data.critical_leading_cause.total)}% affected).`,
        href: data.critical_leading_cause.component === "coverage" ? "/booths?filter=NoAssignment" : undefined,
      },
      canAssign: can("assign_people"),
    },

    boothMap: data && { booths: data.booth_map, counts: data.health },

    attention: (data?.reason_groups ?? []).filter((group) => group.count > 0).map((group) => ({
      key: group.reason,
      count: group.count,
      sentence: `${group.count} ${group.count === 1 ? "booth has" : "booths have"} ${REASONS[group.reason].label}`,
      href: `/booths?filter=${REASONS[group.reason].filter}`,
      severity: REASONS[group.reason].severity,
      booths: group.booths,
      detail: group.overdue_tasks === null ? undefined : `${group.overdue_tasks} ${group.overdue_tasks === 1 ? "task" : "tasks"} across ${group.count} ${group.count === 1 ? "booth" : "booths"}`,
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

    announcements: announcements.data ?? [],
    announcementsLoading: announcements.isPending,
    announcementsError: announcements.error?.message ?? "",
    retryAnnouncements: () => announcements.refetch(),
  };
}
