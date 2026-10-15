import { api } from "@/lib/api";
import type { Issue } from "./types";

export const issuesApi = {
  list: () => api.get<Issue[]>("/issues"),
  acknowledge: (id: number) => api.post<void>(`/issues/${id}/ack`),
};
