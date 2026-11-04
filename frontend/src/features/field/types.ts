import type { TaskBucket } from "@/lib/status";

/** GET /api/v1/m/home (app/routers/api.py) */
export type FieldBooth = { id: number; number: number; village: string; electors?: number | null };
export type FieldHomeTotals = { open_tasks: number; overdue: number; open_issues: number; booths: number; streak: number };
export type FieldHomeBoothRow = {
  id: number; number: number; village: string;
  pending: number; done: number; total: number; open_issues: number;
};
export type FieldHomeWeek = {
  date: string; label: string; count: number;
  tasks: { id: number; title: string; booth: number }[];  // first few completed that day
};
export type FieldHomeIssue = {
  id: number; text: string; booth: number; status: "open" | "ack"; mine: boolean; age: string;
};
export type FieldHome = {
  greeting: string;
  first_name: string;
  covers: string;
  booths: FieldBooth[];
  booth: FieldBooth | null;
  pending: number;
  open_issues: number;
  streak: number;
  updated_today: boolean;
  unread: number;
  announcements: FieldAnnouncement[];
  totals: FieldHomeTotals;
  booth_rows: FieldHomeBoothRow[];
  week: FieldHomeWeek[];
  next_tasks: FieldTask[];  // my open tasks everywhere, most urgent first (at most 3)
  recent_issues: FieldHomeIssue[];  // newest open/ack issues at my booths (at most 3)
};

export type FieldAnnouncement = {
  id: number;
  title: string;
  body: string;
  priority: "normal" | "high" | "urgent";
  require_ack: boolean;
  when: string;
  is_new: boolean;
  acknowledged: boolean;
  created_by: string | null;
};

/** GET /api/v1/m/tasks: the same task shape as the leaders' list (TaskOut) */
export type FieldTask = {
  id: number;
  title: string;
  booth: number;
  priority: "normal" | "high" | "urgent";
  status: "pending" | "progress" | "on_hold" | "done" | "overdue";
  state: "pending" | "progress" | "on_hold" | "done";
  due: string;
  overdue: boolean;
};

/** GET /api/v1/m/task-board: every task of mine, bucketed by urgency under each booth I cover. */
export type FieldBoardTask = {
  id: number;
  title: string;
  booth: number;
  due: string;
  bucket: TaskBucket;
  overdue: boolean;
};
export type FieldBoardBooth = FieldBooth & {
  active: number;   // my open tasks here
  completed: number;
  overdue: number;
  on_hold: number;
  tasks: FieldBoardTask[];  // overdue first, then due today/upcoming, completed last
};
export type FieldTaskBoard = {
  server_now: string;
  counts: { overdue: number; today: number; on_hold: number; completed: number };
  booths: FieldBoardBooth[];  // booths with overdue work first
};

/** GET /api/v1/m/report-options */
export type ReportOptions = {
  booths: FieldBooth[];
  booth: FieldBooth | null;
  blocking: { id: number; title: string } | null;
  kinds: { value: string; label: string }[];
};
export type ReportInput = {
  booth_id: number;
  kind: string;
  text: string;
  priority: "normal" | "high" | "urgent";
  task_id: number | null;
  latitude: number | null;
  longitude: number | null;
  photo: File | null;
  voice: File | null;
};

/** GET /api/v1/m/booths */
export type FieldBooths = {
  booth: FieldBooth | null;
  booths: (FieldBooth & { electors: number; polling_location: string; done: number; total: number })[];
};

/** GET /api/v1/m/daily */
export type FieldDaily = {
  date: string;
  booths: FieldBooth[];
  booth: FieldBooth | null;
  done_today: number;
  remaining: number;
  submitted_today: number[];
  existing: { summary: string; households_visited: number; has_problem: boolean | null } | null;
};
export type DailyInput = { booth_id: number; summary: string; households_visited: number };

/** GET /api/v1/m/me */
export type FieldMe = {
  name: string;
  initials: string;
  phone: string;
  covers: string;
  booths: number;
  tasks_total: number;
  tasks_done: number;
  issues: number;
  today: { time: string; action: string }[];
};
