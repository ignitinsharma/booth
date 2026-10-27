import { api } from "@/lib/api";
import type { ActivityFilters, ActivityOptions, ActivityPage } from "./types";

function query(filters: ActivityFilters, after?: string | null) {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.booth_id) params.set("booth_id", String(filters.booth_id));
  if (filters.person_id) params.set("person_id", String(filters.person_id));
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.order === "asc") params.set("order", "asc");
  if (after) params.set("after", after);
  return params.toString();
}

export const activityApi = {
  page: (filters: ActivityFilters, after: string | null, signal?: AbortSignal) =>
    api.get<ActivityPage>(`/activity?${query(filters, after)}`, { signal }),
  options: () => api.get<ActivityOptions>("/activity/options"),
  csvUrl: (filters: ActivityFilters) => `/api/v1/activity.csv?${query(filters)}`,
};
