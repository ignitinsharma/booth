import { api } from "@/lib/api";
import type { DailySummaries, DailySummaryItem, Dashboard } from "./types";

export const dashboardApi = {
  get: () => api.get<Dashboard>("/dashboard"),
};

export const dailySummariesApi = {
  get: () => api.get<DailySummaries>("/messages/summaries"),
  generate: (threadId: number, date: string) =>
    api.post<DailySummaryItem>(`/messages/summaries/${threadId}/generate?date=${encodeURIComponent(date)}`),
};
