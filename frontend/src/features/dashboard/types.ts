/** GET /api/v1/dashboard (DashboardOut in app/routers/api.py) */
export type Health = "good" | "attention" | "critical";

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

export type FeedKind = "task" | "issue" | "message" | "update" | "assign" | "admin" | "info";

export type FeedItem = {
  id: number;
  kind: FeedKind;
  action: string;
  actor: string;
  booth_id: number | null;
  booth_number: number | null;
  when: string;
};

export type Dashboard = {
  greeting: string;
  date: string;
  booths: number;
  people: number;
  activities_today: number;
  health: Record<Health, number>;
  uncovered: number;
  issues: { urgent: number; open: number; resolved: number };
  attention: AttentionBooth[];
  feed: FeedItem[];
};
