import type { ActivityItem } from "@/components/shared/ActivityList";
import type { Health } from "@/lib/health";
import type { IssueStatus, TaskStatus } from "@/lib/status";

/** GET /api/v1/booths (BoothOut in app/routers/api.py) */
export type Booth = {
  id: number;
  number: number;
  village: string;
  electors: number;
  constituency: string;
  people: string[];
  covered: boolean;
  score: number;
  status: Health;
  pending_tasks: number;
  on_hold_tasks: number;
  overdue_tasks: number;
  open_issues: number;
  last_activity: string | null;
  last_active: string;
  attention_reasons: string[];
};

export type BoothPage = {
  items: Booth[];
  next_cursor: string | null;
  total: number;
  filtered_total: number;
  counts: Record<string, number>;
};

/** GET /api/v1/booths/{id} (BoothDetailOut in app/routers/api.py) */
export type BoothDetail = {
  id: number;
  number: number;
  village: string;
  constituency: string;
  electors: number;
  polling_location: string;
  contact: string | null;
  score: number;
  status: Health;
  score_parts: { key: string; label: string; value: number; weight: number }[];
  pending_tasks: number;
  on_hold_tasks: number;
  overdue_tasks: number;
  open_issues: number;
  update_days: number;
  last_active: string;
  people: { id: number; name: string; phone: string; is_contact: boolean; is_active: boolean; other_booths: string }[];
  tasks: { id: number; title: string; assignee: string | null; priority: string; status: TaskStatus; due: string }[];
  issues: { id: number; kind: string; priority: string; status: IssueStatus; text: string; reported_by: string; when: string }[];
  feed: ActivityItem[];
};
