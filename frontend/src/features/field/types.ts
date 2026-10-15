/** GET /api/v1/m/home (app/routers/api.py) */
export type FieldBooth = { id: number; number: number; village: string };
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
  announcements: { id: number; title: string; body: string; priority: "normal" | "high" | "urgent"; require_ack: boolean; when: string }[];
};

/** GET /api/v1/m/tasks: the same task shape as the leaders' list (TaskOut) */
export type FieldTask = {
  id: number;
  title: string;
  booth: number;
  priority: "normal" | "high" | "urgent";
  status: "pending" | "progress" | "done" | "overdue";
  state: "pending" | "progress" | "done";
  due: string;
  overdue: boolean;
};
export type FieldTasks = { booths: FieldBooth[]; booth: FieldBooth | null; tasks: FieldTask[] };
