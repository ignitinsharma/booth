import type { TaskDetail } from "@/features/tasks";
import { api } from "@/lib/api";
import type { FieldHome, FieldTasks } from "./types";

export const fieldApi = {
  /** Passing a booth makes it the current booth (kept in the session, shared with the old /m app). */
  home: (booth?: number) => api.get<FieldHome>(`/m/home${booth ? `?booth=${booth}` : ""}`),
  tasks: () => api.get<FieldTasks>("/m/tasks"),
  task: (id: number) => api.get<TaskDetail>(`/m/tasks/${id}`),
  startTask: (id: number) => api.post<void>(`/m/tasks/${id}/start`),
  sendUpdate: (id: number, note: string, photo: File | null) => {
    const form = new FormData();
    form.set("note", note);
    if (photo) form.set("photo", photo);
    return api.post<void>(`/m/tasks/${id}/update`, form);
  },
  completeTask: (id: number) => api.post<void>(`/m/tasks/${id}/complete`, { note: "" }),
  ack: (id: number) => api.post<void>(`/m/announcements/${id}/ack`),
  badges: () => api.get<{ unread: number }>("/m/badges"),
};
