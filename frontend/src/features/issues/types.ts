import type { IssueKind, IssueStatus } from "@/lib/status";

/** GET /api/v1/issues (IssueOut in app/routers/api.py) */
export type Issue = {
  id: number;
  booth: number;
  booth_id: number;
  kind: IssueKind;
  priority: "normal" | "high" | "urgent";
  status: IssueStatus;
  text: string;
  reported_by: string | null;
  created_at: string;
  when: string;
  has_photo: boolean;
  has_voice: boolean;
  blocking_task_id: number | null;
  follow_up_task_id: number | null;
  resolved_this_week: boolean;
};
