import type { Health } from "@/lib/health";

/** GET /api/v1/booths (BoothOut in app/routers/api.py) */
export type Booth = {
  id: number;
  number: number;
  village: string;
  electors: number;
  constituency: string;
  people: string[];
  score: number;
  status: Health;
  pending_tasks: number;
  overdue_tasks: number;
  open_issues: number;
  last_activity: string | null;
  last_active: string;
};
