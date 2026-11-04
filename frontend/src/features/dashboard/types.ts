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
