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
