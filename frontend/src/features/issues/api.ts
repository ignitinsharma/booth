import { api } from "@/lib/api";
import type { Issue, IssueDetail, IssueInput, IssueOptions } from "./types";

export const issuesApi = {
  list: () => api.get<Issue[]>("/issues"),
  newOptions: () => api.get<IssueOptions>("/issues/new-options"),
  create: (input: IssueInput) => api.post<{ id: number }>("/issues", input),
  acknowledge: (id: number) => api.post<void>(`/issues/${id}/ack`),
  get: (id: number) => api.get<IssueDetail>(`/issues/${id}`),
  resolve: (id: number, note: string) => api.post<void>(`/issues/${id}/resolve`, { note }),
  dismiss: (id: number, note: string) => api.post<void>(`/issues/${id}/dismiss`, { note }),
  reopen: (id: number, target?: "new" | "acknowledged") => api.post<void>(`/issues/${id}/reopen${target ? `?target=${target}` : ""}`),
  ask: (id: number, question: string) => api.post<{ thread_id: number }>(`/issues/${id}/ask`, { question }),
};
