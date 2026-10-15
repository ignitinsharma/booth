import type { Health } from "@/lib/health";

export type ReportRange = "today" | "7d" | "30d";

/** GET /api/v1/reports (app/routers/api.py). "In range" counts use the chosen range; overdue and open issues are now. */
export type Report = {
  range: ReportRange;
  label: string;
  date: string;
  summary: { booths: number; people: number; done: number; issues: number; uncovered: number };
  booths: { id: number; number: number; village: string; people: number; done: number; overdue: number; open_issues: number; updates: number; score: number; status: Health }[];
  people: { id: number; name: string; booths: number[]; done: number; overdue: number; issues: number; updates: number; last_seen: string }[];
};
