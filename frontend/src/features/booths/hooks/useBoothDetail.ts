"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMe } from "@/features/auth/hooks/useMe";
import { toastManager } from "@/components/ui/ToastProvider";
import { messagesApi } from "@/features/messages/api";
import { ApiError } from "@/lib/api";
import { plural } from "@/lib/format";
import { HEALTH } from "@/lib/health";
import { ISSUE_STATUS, TASK_STATUS } from "@/lib/status";
import { boothsApi } from "../api";

const TABS = ["overview", "people", "tasks", "issues", "activity"] as const;
export type BoothTab = (typeof TABS)[number];

const scoreTone = (v: number) => (v >= 75 ? "green" : v >= 50 ? "orange" : "red") as "green" | "orange" | "red";

export function useBoothDetail() {
  const id = Number(useParams<{ id: string }>().id);
  const router = useRouter();
  const pathname = usePathname();
  const tabParam = useSearchParams().get("tab");
  const tab: BoothTab = TABS.find((t) => t === tabParam) ?? "overview";
  const { can } = useMe();
  const openMessage = useMutation({
    mutationFn: () => messagesApi.openBooth(id),
    onSuccess: ({ thread_id }) => {
      if (Number.isInteger(thread_id) && thread_id > 0) router.push(`/messages?thread=${thread_id}`);
      else toastManager.add({ title: "Couldn't open conversation", description: "No thread was returned.", type: "error" });
    },
    onError: (error: Error) => toastManager.add({ title: "Couldn't open conversation", description: error.message, type: "error" }),
  });

  const { data: b, isPending, error, refetch } = useQuery({
    queryKey: ["booth", id],
    queryFn: () => boothsApi.get(id),
    enabled: Number.isInteger(id),
  });

  return {
    id,
    isLoading: isPending,
    notFound: !Number.isInteger(id) || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    canAssignTask: can("create_task"),
    canAssignPeople: can("assign_people"),
    openMessage: () => openMessage.mutate(),
    openingMessage: openMessage.isPending,
    tab,
    setTab: (t: BoothTab) => router.replace(t === "overview" ? pathname : `${pathname}?tab=${t}`, { scroll: false }),
    tabs: b
      ? [
          { value: "overview" as const, label: "Overview" },
          { value: "people" as const, label: "People", count: b.people.length },
          { value: "tasks" as const, label: "Tasks", count: b.tasks.length },
          { value: "issues" as const, label: "Issues", count: b.issues.length },
          { value: "activity" as const, label: "Activity" },
        ]
      : [],
    booth: b && {
      ...b,
      health: HEALTH[b.status],
      subtitle: [
        b.village,
        b.constituency,
        `${b.electors.toLocaleString("en-IN")} electors`,
        b.people.length ? `${plural(b.people.length, "person", "people")} assigned` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      summary: [
        { label: "Polling location", value: b.polling_location || "—" },
        { label: "Point of contact", value: b.contact ?? "—" },
        { label: "Open tasks", value: String(b.pending_tasks) },
        { label: "On hold tasks", value: String(b.on_hold_tasks) },
        { label: "Overdue tasks", value: String(b.overdue_tasks), alert: b.overdue_tasks > 0 },
        { label: "Open issues", value: String(b.open_issues), alert: b.open_issues > 0 },
        { label: "Daily updates", value: `${b.update_days} of last 7 days` },
        { label: "Last activity", value: b.last_active },
      ],
      scoreParts: b.score_parts.map((p) => ({ ...p, tone: scoreTone(p.value) })),
      peopleRows: b.people.map((p) => ({
        key: p.id,
        href: `/people/${p.id}`,
        title: `${p.name}${p.is_contact ? " · Contact" : ""}`,
        subtitle: `${p.phone} · ${p.other_booths === "this booth only" ? "This booth only" : `Also ${p.other_booths}`}`,
        trailing: p.is_active ? undefined : "Inactive",
        tone: "neutral" as const,
      })),
      taskRows: b.tasks.map((t) => ({
        key: t.id,
        taskId: t.id,
        title: t.title,
        subtitle: `${t.assignee ?? "Unassigned"} · Due ${t.due}`,
        trailing: TASK_STATUS[t.status].label,
        tone: TASK_STATUS[t.status].tone,
        dot: TASK_STATUS[t.status].color,
        dotLabel: TASK_STATUS[t.status].label,
      })),
      issueRows: b.issues.map((i) => ({
        key: i.id,
        href: `/issues/${i.id}`,
        title: `#${i.id} · ${i.kind}`,
        subtitle: `${i.text} · ${i.reported_by} · ${i.when}`,
        trailing: ISSUE_STATUS[i.status].label,
        tone: ISSUE_STATUS[i.status].tone,
        dot: ISSUE_STATUS[i.status].color,
        dotLabel: ISSUE_STATUS[i.status].label,
      })),
    },
  };
}
