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
  state: "pending" | "progress" | "on_hold" | "done";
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

/** GET /api/v1/tasks/{id} (TaskDetailOut in app/routers/api.py) */
export type TaskEventKind = "created" | "started" | "on_hold" | "resumed" | "progress" | "completed" | "reopened" | "extended" | "reassigned" | "note" | "nudged";
export type TaskDetail = {
  id: number;
  title: string;
  instructions: string;
  booth_id: number;
  booth_number: number;
  village: string;
  assignee_id: number | null;
  assignee: string | null;
  priority: Priority;
  status: Task["status"];
  state: Task["state"];
  overdue: boolean;
  /** UTC timestamp; the backend stores datetimes without a timezone suffix. */
  due_at: string | null;
  due: string;
  created_by: string | null;
  people: { id: number; name: string }[];
  events: { id: number; kind: TaskEventKind; note: string; author: string; when: string; photo: string | null }[];
};
