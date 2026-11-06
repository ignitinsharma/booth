/** GET /api/v1/dashboard (DashboardOut in app/routers/api.py) */
import type { Health } from "@/lib/health";

export type AttentionBooth = {
  id: number;
  number: number;
  village: string;
  score: number;
  status: Exclude<Health, "good">;
  covered: boolean;
  open_issues: number;
  overdue: number;
  last_activity: string;
};

export type Dashboard = {
  greeting: string;
  date: string;
  booths: number;
  people: number;
  activities_today: number;
  health: Record<Health, number>;
  booth_map: { id: number; number: number; village: string; score: number; status: Health }[];
  uncovered: number;
  issues: { urgent: number; open: number; resolved: number };
  attention: AttentionBooth[];
  reason_groups: {
    reason: "no_assignment" | "serious_issues" | "overdue_tasks" | "inactive_3_days" | "no_updates_7_days";
    count: number;
    booths: { id: number; number: number; village: string }[];
    overdue_tasks: number | null;
  }[];
  critical_leading_cause: {
    component: "activity" | "tasks" | "issues" | "coverage" | "updates";
    affected: number;
    total: number;
  } | null;
};

/** GET /api/v1/messages/summaries (SummariesOut in app/routers/api/schemas.py) */
export type DailySummaryStatus = "pending" | "completed" | "failed";

export type DailySummaryItem = {
  thread_id: number;
  title: string;
  kind: "booth" | "direct" | "group";
  message_count: number;
  summary: string;
  bullets: string[];
  status: DailySummaryStatus;
};

export type DailySummaries = {
  enabled: boolean;
  date: string;
  items: DailySummaryItem[];
  pending: number;
  failed: number;
  is_fallback: boolean;
};

export type BoardPage<T> = { items: T[]; next_cursor: string | null; counts?: Record<string, number> };
export type TaskBoardColumn = "todo" | "in_progress" | "on_hold" | "done";
export type TaskBoard = {
  columns: Record<TaskBoardColumn, BoardPage<BoardTask>>;
  counts: Record<TaskBoardColumn, number>;
};
export type BoardTask = { id: number; title: string; booth_number: number; village: string; assignee: { id: number; name: string } | null; due_label: string; due_at: string | null; is_overdue: boolean; priority: "normal" | "high" | "urgent"; status: "pending" | "progress" | "on_hold" | "done" };
export type BoardIssue = { id: number; text: string; booth_number: number; village: string; reporter: string | null; ago: string; priority: "normal" | "high" | "urgent"; status: "open" | "ack" | "resolved" | "dismissed" };
export type BoardAnnouncement = { id: number; title: string; body_preview: string; audience: string; created_date: string; read_count: number; recipient_count: number; read_pct: number };
export type BoardPerson = { id: number; name: string; is_lead: boolean; booths: number[]; checkin_days: boolean[]; checkin_dates: string[]; tasks_done: number; tasks_total: number; silent_days: number | null; status: "on_track" | "silent" };
