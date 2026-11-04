/** Display labels, dot colours and lozenge tones for statuses and priorities (app/labels.py). One source for every page. */
import type { LozengeTone } from "@/components/ui/lozenge";

type Status = { label: string; color: string; tone: LozengeTone };

const COLOR = {
  red: "var(--color-danger)",
  orange: "var(--color-data-orange)",
  blue: "var(--color-primary)",
  green: "var(--color-success)",
  grey: "var(--color-data-gray)",
};

export type IssueStatus = "open" | "ack" | "resolved" | "dismissed";
export const ISSUE_STATUS: Record<IssueStatus, Status> = {
  open: { label: "Open", color: COLOR.red, tone: "danger" },
  ack: { label: "Acknowledged", color: COLOR.blue, tone: "info" },
  resolved: { label: "Resolved", color: COLOR.green, tone: "success" },
  dismissed: { label: "Dismissed", color: COLOR.grey, tone: "neutral" },
};

export type TaskStatus = "pending" | "progress" | "on_hold" | "done" | "overdue";
export const TASK_STATUS: Record<TaskStatus, Status> = {
  pending: { label: "Pending", color: COLOR.grey, tone: "neutral" },
  progress: { label: "In progress", color: COLOR.blue, tone: "info" },
  on_hold: { label: "On hold", color: COLOR.orange, tone: "warning" },
  done: { label: "Completed", color: COLOR.green, tone: "success" },
  overdue: { label: "Overdue", color: COLOR.red, tone: "danger" },
};

export type TaskBucket = "overdue" | "today" | "upcoming" | "on_hold" | "completed";

/** How a task reads on the tasks board: how soon it's due, not its workflow status (app/services/field.py). */
export const TASK_BUCKET: Record<TaskBucket, Status> = {
  overdue: { label: "Overdue", color: COLOR.red, tone: "danger" },
  today: { label: "Due today", color: COLOR.orange, tone: "warning" },
  upcoming: { label: "Upcoming", color: "var(--color-text-subtlest)", tone: "neutral" },
  on_hold: { label: "On hold", color: COLOR.orange, tone: "warning" },
  completed: { label: "Completed", color: COLOR.green, tone: "success" },
};

type Chip = { label: string; tone: LozengeTone };

/** Only raised priorities get a lozenge, so normal tasks stay quiet. */
export const PRIORITY: Record<"normal" | "high" | "urgent", Chip | null> = {
  normal: null,
  high: { label: "High", tone: "warning" },
  urgent: { label: "Urgent", tone: "danger" },
};

const PRIORITY_EDGE = { normal: "var(--color-text-subtlest)", high: "var(--color-data-orange)", urgent: "var(--color-data-red)" };

/** How a task reads in a list: completed, held and overdue show their status. */
export function taskLook(t: { status: TaskStatus; priority: "normal" | "high" | "urgent" }) {
  if (t.status === "done" || t.status === "on_hold" || t.status === "overdue") {
    const s = TASK_STATUS[t.status];
    return { edge: s.color, chip: { label: s.label, tone: s.tone } };
  }
  return { edge: PRIORITY_EDGE[t.priority], chip: PRIORITY[t.priority] ?? { label: "Normal", tone: "neutral" as LozengeTone } };
}

export type IssueKind = "problem" | "task_problem" | "information" | "urgent" | "other";
export const ISSUE_KIND: Record<IssueKind, string> = {
  problem: "Problem",
  task_problem: "Task problem",
  information: "Information",
  urgent: "Urgent",
  other: "Other",
};

/** Announcements call "high" priority "Important" (app/labels.py ANNOUNCE_PRIORITY). */
export const ANNOUNCE_PRIORITY: Record<"normal" | "high" | "urgent", Chip | null> = {
  normal: null,
  high: { label: "Important", tone: "warning" },
  urgent: { label: "Urgent", tone: "danger" },
};
