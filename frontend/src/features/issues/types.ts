import type { IssueKind, IssueStatus } from "@/lib/status";

export type IssueBooth = { id: number; number: number; village: string };
export type IssueOptions = {
  booths: IssueBooth[];
  kinds: { value: string; label: string }[];
  priorities: { value: string; label: string }[];
  prefill: { booth_id: number | null; kind: string; priority: string; text: string };
};
export type IssueInput = { booth_id: number; kind: string; priority: string; text: string };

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

/** GET /api/v1/issues/{id} (IssueDetailOut in app/routers/api.py) */
export type IssueDetail = {
  id: number;
  booth_id: number;
  booth_number: number;
  village: string;
  kind: IssueKind;
  priority: Issue["priority"];
  status: IssueStatus;
  text: string;
  reported_by: string | null;
  mine: boolean;
  reported: string;
  acknowledged: string;
  follow_up_task: { id: number; title: string } | null;
  blocking_task: { id: number; title: string } | null;
  latitude: number | null;
  longitude: number | null;
  photo: string | null;
  voice: string | null;
  closed_by: string | null;
  closed: string | null;
  resolution_note: string;
};
