import type { TaskStatus } from "@/lib/status";

/** GET /api/v1/tasks (TaskOut in app/routers/api.py) */
export type Task = {
  id: number;
  title: string;
  booth: number;
  booth_id: number;
  assignee: string | null;
  priority: "normal" | "high" | "urgent";
  status: TaskStatus;
  due_at: string | null;
  due: string;
  overdue: boolean;
  /** Stored status; `status` shows "overdue" instead when late. */
  state: "pending" | "progress" | "done";
};
