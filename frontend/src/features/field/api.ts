import type { TaskDetail } from "@/features/tasks";
import { api } from "@/lib/api";
import type { DailyInput, FieldBooths, FieldDaily, FieldHome, FieldMe, FieldTasks, ReportInput, ReportOptions } from "./types";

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
  reportOptions: (task: number | null) => api.get<ReportOptions>(`/m/report-options${task ? `?task=${task}` : ""}`),
  report: (r: ReportInput) => {
    const form = new FormData();
    form.set("booth_id", String(r.booth_id));
    form.set("kind", r.kind);
    form.set("text", r.text);
    form.set("priority", r.priority);
    if (r.task_id) form.set("task_id", String(r.task_id));
    if (r.latitude !== null && r.longitude !== null) {
      form.set("latitude", String(r.latitude));
      form.set("longitude", String(r.longitude));
    }
    if (r.photo) form.set("photo", r.photo);
    if (r.voice) form.set("voice", r.voice);
    return api.post<{ id: number }>("/m/issues", form);
  },
  booths: () => api.get<FieldBooths>("/m/booths"),
  daily: () => api.get<FieldDaily>("/m/daily"),
  saveDaily: (body: DailyInput) => api.post<{ created: boolean; booth_number: number }>("/m/daily", body),
  me: () => api.get<FieldMe>("/m/me"),
  ack: (id: number) => api.post<void>(`/m/announcements/${id}/ack`),
  badges: () => api.get<{ unread: number }>("/m/badges"),
};
