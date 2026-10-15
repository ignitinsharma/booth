/** Display labels + colours for task and issue statuses (app/labels.py). */
const COLOR = {
  red: "var(--color-data-red)",
  orange: "var(--color-data-orange)",
  blue: "var(--color-data-blue)",
  green: "var(--color-data-green)",
  grey: "var(--color-ink-subtle)",
};

export type IssueStatus = "open" | "ack" | "resolved" | "dismissed";
export const ISSUE_STATUS: Record<IssueStatus, { label: string; color: string }> = {
  open: { label: "Open", color: COLOR.red },
  ack: { label: "Acknowledged", color: COLOR.orange },
  resolved: { label: "Resolved", color: COLOR.green },
  dismissed: { label: "Dismissed", color: COLOR.grey },
};

export type TaskStatus = "pending" | "progress" | "done" | "overdue";
export const TASK_STATUS: Record<TaskStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: COLOR.orange },
  progress: { label: "In progress", color: COLOR.blue },
  done: { label: "Completed", color: COLOR.green },
  overdue: { label: "Overdue", color: COLOR.red },
};

/** Only raised priorities get a chip, so normal tasks stay quiet. */
export const PRIORITY: Record<"normal" | "high" | "urgent", { label: string; className: string } | null> = {
  normal: null,
  high: { label: "High", className: "bg-tint-peach text-data-orange" },
  urgent: { label: "Urgent", className: "bg-tint-peach text-data-red" },
};

export type IssueKind = "problem" | "task_problem" | "information" | "urgent" | "other";
export const ISSUE_KIND: Record<IssueKind, string> = {
  problem: "Problem",
  task_problem: "Task problem",
  information: "Information",
  urgent: "Urgent",
  other: "Other",
};

/** Announcements call "high" priority "Important" (app/labels.py ANNOUNCE_PRIORITY). */
export const ANNOUNCE_PRIORITY: Record<"normal" | "high" | "urgent", { label: string; className: string } | null> = {
  normal: null,
  high: { label: "Important", className: "bg-tint-peach text-data-orange" },
  urgent: { label: "Urgent", className: "bg-tint-peach text-data-red" },
};
