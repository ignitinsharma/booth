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

/** GET /api/v1/tasks/new-options and POST /api/v1/tasks (app/routers/api.py) */
export type TaskOptions = {
  booths: { id: number; number: number; village: string; people: { id: number; name: string }[] }[];
  prefill: { booth_id: number | null; assignee_id: number | null; title: string; instructions: string; issue_id: number | null };
  today: string;
};
export type Priority = Task["priority"];
export type TaskInput = {
  title: string;
  booth_id: number;
  assignee_id: number | null;
  priority: Priority;
  due_date: string;
  due_time: string;
  instructions: string;
  issue_id: number | null;
};
