import type { ActivityItem } from "@/components/shared/ActivityList";

export type ActivityKind = "update" | "task" | "issue" | "assign" | "message" | "admin" | "info";
export type ActivityEntry = ActivityItem & { created_at: string; day: string; time: string };
export type ActivityStats = {
  updates_submitted: number;
  households_visited: number;
  booths_reported: number;
  booths_not_reported: number;
  tasks_completed: number;
};
export type ActivityPage = { items: ActivityEntry[]; next_cursor: string | null; stats: ActivityStats; start_date: string; end_date: string };
export type ActivityOptions = { booths: { id: number; label: string }[]; people: { id: number; label: string }[] };
export type ActivityFilters = { from?: string; to?: string; booth_id?: number; person_id?: number; kind?: ActivityKind; order?: "asc" | "desc" };
